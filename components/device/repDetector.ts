/**
 * Détection des répétitions à partir des données BRUTES d'un accéléromètre 3 axes.
 *
 * Le boîtier n'envoie que l'accélération (x, y, z en g, ~100 mesures/s). Tout le reste est
 * calculé ici, dans l'application :
 *
 *  1. Verticale : la gravité est mesurée quand le boîtier est immobile (avant la série, pendant
 *     les pauses). Elle donne la verticale quelle que soit la façon dont le boîtier est fixé.
 *  2. Accélération verticale = projection sur la verticale, gravité retirée, filtrée (passe-bas)
 *     pour supprimer vibrations et chocs. L'accélération horizontale sert à repérer les parasites.
 *  3. Retournements : on intègre l'accélération en vitesse, puis on retire la dérive avec un
 *     filtre passe-haut « à phase nulle » (appliqué dans les deux sens sur les dernières secondes).
 *     Les passages par zéro de cette vitesse donnent les instants où la barre s'arrête en haut et
 *     en bas. C'est ce qui rend le comptage fiable malgré la dérive de l'accéléromètre.
 *  4. Mesure précise de chaque montée et descente entre deux retournements (vitesse nulle aux
 *     deux bouts) : déplacement (amplitude), vitesse moyenne et de pic, durées, pauses.
 *  5. Classement : répétition, demi-répétition (amplitude < 80 % de la référence), ou mouvement
 *     parasite ignoré (trop petit, trop bref, trop horizontal : marcher, reposer la barre…).
 *
 * Le résultat est un RepEvent, exactement comme si le boîtier avait compté lui-même : l'analyse de
 * série, le moteur de décision et le coach IA fonctionnent sans changement. Chaque répétition est
 * annoncée moins d'une seconde après la fin de la montée (le temps de confirmer le retournement).
 *
 * L'amplitude de référence de chaque exercice s'apprend toute seule (meilleures reps de la
 * première série) : aucune calibration manuelle n'est nécessaire.
 */
import { referenceFor, confirmedReference } from './amplitudeReference';
import { REP_FLAGS, type RepEvent } from './protocol';

const G = 9.81;

/** Une mesure de l'accéléromètre : temps (ms) et accélération en g. */
export interface AccelSample {
  t: number;
  x: number;
  y: number;
  z: number;
}

/** Ce que l'algorithme a décidé pour chaque montée (affiché dans le mode labo). */
export interface MovementVerdict {
  startMs: number;
  endMs: number;
  kind: 'rep' | 'partial' | 'ignored';
  /** Raison d'un mouvement ignoré, en clair. */
  reason?: string;
  displacementM: number;
  meanVelocity: number;
  romPercent: number | null;
}

/** Réglages de l'algorithme — à ajuster avec les enregistrements du mode labo. */
export const DETECTOR_SETTINGS = {
  /** Coupure du filtre passe-bas sur l'accélération (Hz). */
  lowPassHz: 6,
  /** Coupure du passe-haut qui retire la dérive de la vitesse (Hz). Plus bas = mouvements lents
   *  mieux suivis, mais dérive moins bien retirée. */
  driftCutoffHz: 0.15,
  /** Délai avant de confirmer un retournement (ms) : effets de bord du filtre. */
  confirmDelayMs: 700,
  /** Immobilité : fenêtre, écart-type maximal, accélération maximale, durée de confirmation. */
  stillWindowMs: 250,
  stillMaxStdG: 0.02,
  stillMaxVertMs2: 0.2,
  stillConfirmMs: 400,
  /** En dessous de cette vitesse (m/s), un aller-retour est du bruit, pas un mouvement. */
  noiseVelocity: 0.1,
  /** Accélération (m/s²) sous laquelle la barre est considérée à l'arrêt à un retournement (pause). */
  turnCalmMs2: 0.4,
  /** Mouvement minimal pour être une répétition (m) et durées limites (ms). */
  minDisplacementM: 0.06,
  /** Une vraie répétition accélère la charge : en dessous, c'est de la dérive du capteur. */
  minPeakAccelMs2: 0.12,
  minPhaseMs: 180,
  maxPhaseMs: 6000,
  /** En dessous de ce % de l'amplitude de référence : mouvement ignoré ; en dessous de partialPercent : demi-rep. */
  ignorePercent: 30,
  partialPercent: 80,
  /** Rapport horizontal / vertical : au-delà = parasite ; entre swayRatio et ce seuil = balancement. */
  maxHorizontalRatio: 1.1,
  swayRatio: 0.45,
  /** Rebond : pause en bas très courte et barre encore lancée en arrivant en bas (part du pic de vitesse). */
  bounceMaxPauseMs: 80,
  bounceArrivalRatio: 0.45,
};

/** Une phase est « en mouvement » tant que la vitesse dépasse cette part de son pic. */
const ACTIVE_FRACTION = 0.08;
/** Signal conservé (ms) : assez pour le filtre et la plus longue phase. */
const BUFFER_MS = 16000;

/** Réglages propres à un exercice, trouvés en étalonnage (5 reps connues). */
export interface DetectorTuning {
  /** Seuil de détection = cette part de l'amplitude habituelle (position filtrée). */
  hysteresisRatio: number;
  /** Seuil minimal (m, position filtrée). */
  minHysteresisM: number;
  /** Amplitude habituelle d'une rep en position filtrée (m) : seuil juste dès la 1re rep. */
  typicalFilteredM: number;
}

export interface DetectorOptions {
  /** +1 si l'effort fait MONTER le boîtier (cas normal : boîtier sur la charge), -1 s'il le fait descendre. */
  concentricDirection?: 1 | -1;
  /** Amplitude de référence connue pour cet exercice (m), sinon apprise. */
  referenceRomM?: number | null;
  onRep?: (event: RepEvent) => void;
  onVerdict?: (verdict: MovementVerdict) => void;
  /** Appelé quand une nouvelle amplitude de référence a été apprise. */
  onReference?: (romM: number) => void;
  /** Réglages appris par étalonnage pour cet exercice (voir calibration.ts). */
  tuning?: DetectorTuning | null;
  /** Diagnostic : chaque phase détectée (montée = 1, descente = -1). */
  onPhase?: (phase: { dir: 1 | -1; startMs: number; endMs: number }) => void;
}

interface Measured {
  dir: 1 | -1;
  disp: number;
  peak: number;
  durationMs: number;
  activeStartMs: number;
  activeEndMs: number;
  arrivalRatio: number;
  /** Plus forte accélération dans le sens du mouvement (m/s²) : une vraie montée pousse la charge vers le haut. */
  peakAccel: number;
  horizontalRatio: number;
}

// ---------------------------------------------------------------------------
// Filtres
// ---------------------------------------------------------------------------

interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

/** Coefficients Butterworth d'ordre 2 (transformée bilinéaire). */
function butterworth(kind: 'low' | 'high', cutoffHz: number, fs: number): Biquad {
  const k = Math.tan((Math.PI * cutoffHz) / fs);
  const norm = 1 / (1 + Math.SQRT2 * k + k * k);
  const a1 = 2 * (k * k - 1) * norm;
  const a2 = (1 - Math.SQRT2 * k + k * k) * norm;
  return kind === 'low'
    ? { b0: k * k * norm, b1: 2 * k * k * norm, b2: k * k * norm, a1, a2 }
    : { b0: norm, b1: -2 * norm, b2: norm, a1, a2 };
}

/** Filtre un signal ; l'état initial est celui du régime permanent sur la première valeur. */
function runBiquad(f: Biquad, x: number[]): number[] {
  const y = new Array<number>(x.length);
  const dcGain = (f.b0 + f.b1 + f.b2) / (1 + f.a1 + f.a2);
  let x1 = x[0], x2 = x[0], y1 = x[0] * dcGain, y2 = x[0] * dcGain;
  for (let i = 0; i < x.length; i++) {
    const v = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

/** Filtrage aller-retour (phase nulle), avec prolongement par réflexion aux deux bouts. */
function filtfilt(f: Biquad, x: number[], pad: number): number[] {
  if (x.length < 3) return [...x];
  const p = Math.min(pad, x.length - 1);
  const head = Array.from({ length: p }, (_, i) => 2 * x[0] - x[p - i]);
  const tail = Array.from({ length: p }, (_, i) => 2 * x[x.length - 1] - x[x.length - 2 - i]);
  const forward = runBiquad(f, [...head, ...x, ...tail]);
  const backward = runBiquad(f, forward.reverse()).reverse();
  return backward.slice(p, p + x.length);
}

/** Passe-bas en continu, un pas par mesure. */
class StreamingLowPass {
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  private primed = false;
  constructor(private f: Biquad) {}
  step(x: number) {
    if (!this.primed) {
      this.x1 = this.x2 = this.y1 = this.y2 = x;
      this.primed = true;
    }
    const y = this.f.b0 * x + this.f.b1 * this.x1 + this.f.b2 * this.x2 - this.f.a1 * this.y1 - this.f.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

const round = (value: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

// ---------------------------------------------------------------------------
// Détecteur
// ---------------------------------------------------------------------------

export class RepDetector {
  private readonly s = DETECTOR_SETTINGS;
  private readonly dir: 1 | -1;
  private reference: number | null;
  /** Référence mémorisée pour l'exercice (séances précédentes). */
  private readonly prior: number | null;
  /** Amplitude de chaque rep comptée dans la série. */
  private amplitudes: number[] = [];

  private t: number[] = [];
  private vert: number[] = [];
  private horiz: number[] = [];

  private gravity: [number, number, number] | null = null;
  private restSum: [number, number, number] = [0, 0, 0];
  private restCount = 0;
  private recentRaw: AccelSample[] = [];
  private quietSince: number | null = null;
  private lpVert: StreamingLowPass | null = null;
  private lpHoriz: StreamingLowPass | null = null;
  private sampleCount = 0;

  /** Fin (ms) de la dernière phase déjà traitée. */
  private processedUntil = -Infinity;
  private repIndex = 0;

  constructor(private options: DetectorOptions = {}) {
    this.dir = options.concentricDirection ?? 1;
    this.prior = options.referenceRomM && options.referenceRomM > 0 ? options.referenceRomM : null;
    this.reference = this.prior;
  }

  get referenceRomM() {
    return this.reference;
  }

  /** Ajoute des mesures (dans l'ordre chronologique). */
  push(samples: AccelSample[]) {
    for (const sample of samples) this.step(sample);
  }

  /** Fin de série : analyse aussi les dernières mesures, sans attendre de confirmation. */
  flush() {
    this.analyze(true);
  }

  // ---------------------------------------------------------------------------

  private step(sample: AccelSample) {
    // Immobilité : les trois axes stables sur une courte fenêtre.
    this.recentRaw.push(sample);
    while (this.recentRaw.length > 1 && sample.t - this.recentRaw[0].t > this.s.stillWindowMs) this.recentRaw.shift();
    const n = this.recentRaw.length;
    const mean: [number, number, number] = [0, 0, 0];
    for (const r of this.recentRaw) { mean[0] += r.x; mean[1] += r.y; mean[2] += r.z; }
    mean[0] /= n; mean[1] /= n; mean[2] /= n;
    let variance = 0;
    for (const r of this.recentRaw) variance += (r.x - mean[0]) ** 2 + (r.y - mean[1]) ** 2 + (r.z - mean[2]) ** 2;
    const std = Math.sqrt(variance / n);
    const windowFull = n >= 5 && sample.t - this.recentRaw[0].t >= this.s.stillWindowMs * 0.8;
    const quiet = windowFull && std < this.s.stillMaxStdG;

    if (!this.gravity && quiet) this.gravity = [...mean];
    if (!this.gravity) return; // on attend un premier instant immobile
    const gMag = Math.hypot(...this.gravity);
    const along = (sample.x * this.gravity[0] + sample.y * this.gravity[1] + sample.z * this.gravity[2]) / gMag;
    const rawVert = (along - gMag) * G;

    if (quiet && Math.abs(rawVert) < this.s.stillMaxVertMs2) this.quietSince ??= sample.t;
    else this.quietSince = null;
    const still = this.quietSince !== null && sample.t - this.quietSince >= this.s.stillConfirmMs;
    if (still) {
      if (this.repIndex === 0) {
        // Avant la série : moyenne longue (chaque millième de g compte, car il s'intègre).
        this.restSum[0] += sample.x; this.restSum[1] += sample.y; this.restSum[2] += sample.z;
        this.restCount += 1;
        if (this.restCount >= 20) this.gravity = this.restSum.map((v) => v / this.restCount) as [number, number, number];
      } else {
        // Pendant la série : affinage lent, seulement si la direction change à peine (< 3°).
        const cos = (mean[0] * this.gravity[0] + mean[1] * this.gravity[1] + mean[2] * this.gravity[2]) / (Math.hypot(...mean) * gMag);
        if (cos > Math.cos((3 * Math.PI) / 180)) {
          this.gravity = this.gravity.map((g, i) => g * 0.995 + mean[i] * 0.005) as [number, number, number];
        }
      }
    }

    const hx = sample.x - (along * this.gravity[0]) / gMag;
    const hy = sample.y - (along * this.gravity[1]) / gMag;
    const hz = sample.z - (along * this.gravity[2]) / gMag;

    if (!this.lpVert || !this.lpHoriz) {
      const dt = this.t.length ? (sample.t - this.t[this.t.length - 1]) / 1000 : 0.01;
      const fs = 1 / Math.min(0.05, Math.max(0.002, dt || 0.01));
      this.lpVert = new StreamingLowPass(butterworth('low', this.s.lowPassHz, fs));
      this.lpHoriz = new StreamingLowPass(butterworth('low', this.s.lowPassHz, fs));
    }
    this.t.push(sample.t);
    this.vert.push(this.lpVert.step(rawVert * this.dir));
    this.horiz.push(this.lpHoriz.step(Math.hypot(hx, hy, hz) * G));
    this.sampleCount += 1;

    // Analyse toutes les 10 mesures (~0,1 s).
    if (this.sampleCount % 10 === 0) this.analyze(false);
    this.trim();
  }

  private trim() {
    if (this.t.length < 400) return;
    const keepFrom = Math.min(this.t[this.t.length - 1] - BUFFER_MS, this.processedUntil - 3000);
    let cut = 0;
    while (cut < this.t.length - 300 && this.t[cut] < keepFrom) cut++;
    if (cut > 100) {
      this.t.splice(0, cut);
      this.vert.splice(0, cut);
      this.horiz.splice(0, cut);
    }
  }

  /**
   * Repère les montées et descentes, puis place précisément chaque retournement, et traite
   * chaque montée nouvellement terminée.
   */
  private analyze(final: boolean) {
    const n = this.t.length;
    if (n < 30) return;
    const fs = 1000 / ((this.t[n - 1] - this.t[0]) / (n - 1));

    // 1. Vitesse sans dérive (intégrale de l'accélération, passe-haut à phase nulle) : elle sert
    //    seulement à trouver les montées et descentes et leur moment de vitesse maximale.
    const raw = new Array<number>(n);
    raw[0] = 0;
    for (let i = 1; i < n; i++) raw[i] = raw[i - 1] + ((this.vert[i] + this.vert[i - 1]) / 2) * ((this.t[i] - this.t[i - 1]) / 1000);
    const hp = filtfilt(butterworth('high', this.s.driftCutoffHz, fs), raw, Math.round(fs * 3));

    const regions: { dir: 1 | -1; start: number; end: number; peakIdx: number }[] = [];
    let start = 0;
    for (let i = 1; i <= n; i++) {
      if (i < n && Math.sign(hp[i]) === Math.sign(hp[start])) continue;
      let peakIdx = start;
      for (let k = start; k < i; k++) if (Math.abs(hp[k]) > Math.abs(hp[peakIdx])) peakIdx = k;
      if (Math.abs(hp[peakIdx]) >= this.s.noiseVelocity && i - start >= 3) {
        regions.push({ dir: hp[peakIdx] >= 0 ? 1 : -1, start, end: i - 1, peakIdx });
      }
      start = i;
    }

    // 2. Chaque montée, une fois la phase suivante commencée (ou le calme revenu).
    const margin = Math.round(1.5 * fs);
    for (let j = 0; j < regions.length; j++) {
      const up = regions[j];
      if (up.dir !== 1 || this.t[up.peakIdx] <= this.processedUntil) continue;
      // Phases voisines de sens opposé (on saute les petites oscillations de même sens).
      let nextJ = j + 1;
      while (nextJ < regions.length && regions[nextJ].dir === 1) nextJ++;
      let prevJ = j - 1;
      while (prevJ >= 0 && regions[prevJ].dir === 1 && this.t[regions[prevJ].peakIdx] > this.processedUntil) prevJ--;
      const next = regions[nextJ];
      // On attend que la fin de la montée soit confirmée (le filtre n'est fiable qu'à distance du
      // bord) : pic de la phase suivante assez ancien, ou calme revenu depuis un moment.
      const settleIdx = next ? next.peakIdx : up.end;
      if (!final && this.t[n - 1] - this.t[settleIdx] < this.s.confirmDelayMs) break;
      const prev = prevJ >= 0 ? regions[prevJ] : undefined;
      const prevPeak = prev ? prev.peakIdx : Math.max(0, up.start - margin);
      const nextPeak = next ? next.peakIdx : Math.min(n - 1, up.end + margin);
      // Seuil de « vitesse faible » : relatif au plus lent des deux mouvements de part et d'autre
      // (une descente lente au tempo va bien moins vite que la montée).
      const upPeak = Math.abs(hp[up.peakIdx]);
      const bottom = this.turnaround(hp, prevPeak, up.peakIdx, 1, prev ? Math.min(upPeak, Math.abs(hp[prev.peakIdx])) : upPeak);
      const top = this.turnaround(hp, up.peakIdx, nextPeak, -1, next ? Math.min(upPeak, Math.abs(hp[next.peakIdx])) : upPeak);

      // Descente qui précède (pour l'excentrique, les pauses et le rebond) : de la fin de la montée
      // précédente au bas du mouvement, même si elle a été découpée en plusieurs morceaux.
      let down: { m: Measured; topTurn: { start: number; end: number } } | null = null;
      if (prev && prev.dir === -1) {
        let firstDownJ = prevJ;
        while (firstDownJ - 1 >= 0 && regions[firstDownJ - 1].dir === -1) firstDownJ--;
        let downPeak = 0;
        for (let k = firstDownJ; k <= prevJ; k++) downPeak = Math.max(downPeak, Math.abs(hp[regions[k].peakIdx]));
        const prevUp = firstDownJ >= 1 ? regions[firstDownJ - 1] : undefined;
        const firstDown = regions[firstDownJ];
        const topTurn = this.turnaround(
          hp,
          prevUp ? prevUp.peakIdx : Math.max(0, firstDown.start - margin),
          firstDown.peakIdx,
          -1,
          prevUp ? Math.min(downPeak, Math.abs(hp[prevUp.peakIdx])) : downPeak,
        );
        down = { m: this.measure(-1, topTurn.end, bottom.start), topTurn };
      }
      const measured = this.measure(1, bottom.end, top.start);
      // Une montée n'est traitée qu'une fois : on retient sa fin.
      this.processedUntil = Math.max(this.t[up.peakIdx], measured.activeEndMs);
      this.handleUp(measured, down, bottom);
    }
  }

  /**
   * Instant exact d'un retournement entre deux pics de vitesse : la pause (accélération quasi
   * nulle) s'il y en a une, sinon le moment de plus forte accélération dans le sens du retour
   * (vers le haut en bas du mouvement, vers le bas en haut).
   */
  private turnaround(hp: number[], from: number, to: number, sense: 1 | -1, refPeak: number): { start: number; end: number } {
    // Une pause = accélération quasi nulle ET vitesse faible (au milieu d'un mouvement, l'accélération
    // passe aussi par zéro, mais la vitesse y est maximale).
    // Vitesse locale : partie de la vitesse au pic (fiable) et intégrée sur cette courte fenêtre.
    const local: number[] = [hp[from]];
    for (let i = from + 1; i <= to; i++) {
      local.push(local[local.length - 1] + ((this.vert[i] + this.vert[i - 1]) / 2) * ((this.t[i] - this.t[i - 1]) / 1000));
    }
    const slow = 0.25 * refPeak;
    let bestStart = -1;
    let bestLen = 0;
    let runStart = -1;
    for (let i = from; i <= to; i++) {
      const calm = Math.abs(this.vert[i]) < this.s.turnCalmMs2 && Math.abs(local[i - from]) < slow;
      if (calm && runStart < 0) runStart = i;
      if ((!calm || i === to) && runStart >= 0) {
        const runEnd = calm ? i : i - 1;
        if (runEnd - runStart + 1 > bestLen) {
          bestLen = runEnd - runStart + 1;
          bestStart = runStart;
        }
        runStart = -1;
      }
    }
    if (bestLen >= 3) return { start: bestStart, end: bestStart + bestLen - 1 };
    let extreme = from;
    for (let i = from; i <= to; i++) if (this.vert[i] * sense > this.vert[extreme] * sense) extreme = i;
    return { start: extreme, end: extreme };
  }

  /** Mesure précise d'une phase : vitesse nulle aux deux retournements, dérive retirée linéairement. */
  private measure(dir: 1 | -1, i0: number, i1: number): Measured {
    const v: number[] = [0];
    for (let i = i0 + 1; i <= i1; i++) {
      v.push(v[v.length - 1] + ((this.vert[i] + this.vert[i - 1]) / 2) * ((this.t[i] - this.t[i - 1]) / 1000));
    }
    const len = Math.max(1, v.length - 1);
    const drift = v[v.length - 1];
    const c = v.map((value, k) => (value - (drift * k) / len) * dir);
    let peak = 0;
    let disp = 0;
    for (let k = 0; k < c.length; k++) {
      peak = Math.max(peak, c[k]);
      if (k > 0) disp += ((c[k] + c[k - 1]) / 2) * ((this.t[i0 + k] - this.t[i0 + k - 1]) / 1000);
    }
    let a = 0;
    let b = c.length - 1;
    while (a < b && c[a] < peak * ACTIVE_FRACTION) a++;
    while (b > a && c[b] < peak * ACTIVE_FRACTION) b--;
    const periodMs = (this.t[i1] - this.t[i0]) / len;
    let arrival = 0;
    for (let k = Math.max(a, b - Math.round(100 / Math.max(1, periodMs))); k <= b; k++) arrival = Math.max(arrival, c[k]);
    let vertEnergy = 0;
    let horizEnergy = 0;
    let peakAccel = 0;
    for (let i = i0 + a; i <= i0 + b; i++) {
      peakAccel = Math.max(peakAccel, this.vert[i] * dir);
      vertEnergy += this.vert[i] ** 2;
      horizEnergy += this.horiz[i] ** 2;
    }
    return {
      dir,
      disp: Math.max(0, disp),
      peak,
      durationMs: Math.max(10, this.t[i0 + b] - this.t[i0 + a]),
      activeStartMs: this.t[i0 + a],
      activeEndMs: this.t[i0 + b],
      arrivalRatio: peak > 0 ? arrival / peak : 0,
      peakAccel,
      horizontalRatio: vertEnergy > 0 ? Math.sqrt(horizEnergy / vertEnergy) : Infinity,
    };
  }

  private handleUp(
    m: Measured,
    down: { m: Measured; topTurn: { start: number; end: number } } | null,
    bottom: { start: number; end: number },
  ) {
    this.options.onPhase?.({ dir: 1, startMs: m.activeStartMs, endMs: m.activeEndMs });
    if (down) this.options.onPhase?.({ dir: -1, startMs: down.m.activeStartMs, endMs: down.m.activeEndMs });

    const verdict = (kind: MovementVerdict['kind'], reason?: string, romPercent: number | null = null) =>
      this.options.onVerdict?.({
        startMs: m.activeStartMs,
        endMs: m.activeEndMs,
        kind,
        reason,
        displacementM: round(m.disp, 3),
        meanVelocity: round(m.disp / (m.durationMs / 1000), 3),
        romPercent,
      });

    if (m.durationMs < this.s.minPhaseMs) return verdict('ignored', 'mouvement trop bref');
    if (m.durationMs > this.s.maxPhaseMs) return verdict('ignored', 'mouvement trop lent pour une répétition');
    if (m.disp < this.s.minDisplacementM) return verdict('ignored', 'déplacement trop petit');
    if (m.peakAccel < this.s.minPeakAccelMs2) return verdict('ignored', 'aucun effort réel (dérive du capteur)');
    if (m.horizontalRatio > this.s.maxHorizontalRatio) return verdict('ignored', 'mouvement surtout horizontal');

    const reference = this.reference ?? m.disp;
    const romPercent = Math.min(150, (m.disp / reference) * 100);
    if (romPercent < this.s.ignorePercent) return verdict('ignored', 'amplitude trop faible', Math.round(romPercent));

    const d = down && m.activeStartMs - down.m.activeEndMs < 3000 && down.m.disp >= this.s.minDisplacementM * 0.5 ? down : null;
    const bottomPause = this.t[bottom.end] - this.t[bottom.start];
    const topPause = d ? this.t[d.topTurn.end] - this.t[d.topTurn.start] : 0;

    let flags = 0;
    // Rebond : pas de pause en bas et barre encore lancée en arrivant en bas (pas de freinage).
    if (d && bottomPause <= this.s.bounceMaxPauseMs && d.m.arrivalRatio >= this.s.bounceArrivalRatio) flags |= REP_FLAGS.bounce;
    if (m.horizontalRatio >= this.s.swayRatio) flags |= REP_FLAGS.sway;
    const partial = romPercent < this.s.partialPercent;
    if (partial) flags |= REP_FLAGS.partial;

    this.repIndex += 1;
    const event: RepEvent = {
      index: this.repIndex,
      deviceTimeMs: Math.round(m.activeEndMs),
      concentricMs: Math.round(m.durationMs),
      eccentricMs: d ? Math.round(d.m.durationMs) : 0,
      pauseMs: Math.round(Math.min(60000, bottomPause + topPause)),
      meanVelocity: round(m.disp / (m.durationMs / 1000), 3),
      peakVelocity: round(m.peak, 3),
      romPercent: Math.round(romPercent),
      flags,
      romM: round(m.disp, 3),
      priorRomM: this.prior,
    };
    verdict(partial ? 'partial' : 'rep', undefined, event.romPercent);
    this.options.onRep?.(event);
    this.learn(m.disp);
  }

  /**
   * Met à jour la référence avec la rep qui vient d'être comptée : c'est la hauteur des reps que
   * l'on répète dans cette série (voir amplitudeReference.ts). Elle peut monter ET descendre.
   */
  private learn(disp: number) {
    this.amplitudes.push(disp);
    this.reference = referenceFor(this.amplitudes, this.prior);
    const confirmed = confirmedReference(this.amplitudes);
    if (confirmed !== null) this.options.onReference?.(round(confirmed, 3));
  }
}
