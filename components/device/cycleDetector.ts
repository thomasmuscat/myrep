/**
 * Comptage par CYCLES DE MOUVEMENT (méthode 2, remplace RepDetector).
 *
 * Principe, valable quel que soit le gabarit et l'exercice :
 * - la position verticale filtrée de la charge (MotionFilter) oscille : elle descend puis remonte
 *   à chaque rep. On repère ses points hauts et ses points bas avec un SEUIL QUI S'ADAPTE :
 *   30 % de l'amplitude habituelle de la série (jamais moins de 6 cm). Une grande personne au
 *   squat et une petite au curl sont donc traitées pareil, chacune par rapport à elle-même ;
 * - une rep = une MONTÉE complète (point bas → point haut), comptée dès que la charge redescend
 *   ou s'arrête en haut. Ça marche que l'exercice parte d'en haut (squat, développé) ou d'en bas
 *   (soulevé de terre, rowing) ;
 * - l'amplitude est corrigée de l'atténuation du filtre selon la durée de la montée, puis
 *   comparée à la référence de la série (2 reps de même hauteur, voir amplitudeReference.ts) :
 *   < 35 % = mouvement parasite ignoré, < 80 % = demi-rep ;
 * - les mouvements horizontaux, la marche et les petits chocs disparaissent d'eux-mêmes : seule
 *   la composante verticale est gardée, et ils restent sous le seuil.
 */
import { confirmedGroup, confirmedReference, OVERRIDE_GROUP_SIZE, referenceFor, SHORT_SET_RATIO } from './amplitudeReference';
import { MOTION_SETTLE_MS, MotionFilter, positionGainAt, velocityGainAt, type MotionState } from './motionFilter';
import { REP_FLAGS, type RepEvent } from './protocol';
import type { AccelSample, DetectorOptions } from './repDetector';
import { SETUP_PERCENT } from './setAnalysis';

export const CYCLE_SETTINGS = {
  /** Seuil = cette fraction de l'amplitude habituelle (position filtrée). */
  hysteresisRatio: 0.3,
  /** Seuil minimal (m, position filtrée) : en dessous, c'est du bruit ou un geste parasite. */
  minHysteresisM: 0.06,
  /** Arrêt en haut : vitesse sous ce seuil pendant `topPauseMs` = la montée est finie. */
  topStillVelocity: 0.06,
  topPauseMs: 450,
  /** Durée d'une montée acceptable (ms). */
  minConcentricMs: 250,
  maxConcentricMs: 8000,
  /** En dessous de ce % de la référence : mouvement parasite, ignoré. */
  ignorePercent: 35,
  /** En dessous de ce % de la référence : demi-rep. */
  partialPercent: 80,
  /** Amplitude minimale d'une rep, une fois corrigée (m). */
  minRomM: 0.05,
  bufferMs: 20000,
} as const;

/** Correction du léger biais de la vitesse moyenne mesurée (voir confirmTop). */
const VELOCITY_CALIBRATION = 0.95;
/** Seuil (part du pic de vitesse) qui délimite la montée. */
const TH = 0.2;

type Mode = 'start' | 'seekMax' | 'seekMin';

interface Extreme {
  t: number;
  p: number;
}

const round = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

export class CycleRepDetector {
  private readonly filter = new MotionFilter();
  private readonly buf: MotionState[] = [];
  private readonly dir: 1 | -1;
  private prior: number | null;
  private mode: Mode = 'start';
  private runMin: Extreme | null = null;
  private runMax: Extreme | null = null;
  private cand: Extreme | null = null;
  private lastBottom: Extreme | null = null;
  private lastTop: Extreme | null = null;
  private stillSince: number | null = null;
  private amplitudesFiltered: number[] = [];
  private amplitudes: number[] = [];
  private reference: number | null;
  private count = 0;
  private hadFullRep = false;
  private firstT: number | null = null;
  /**
   * Mouvements écartés UNIQUEMENT parce qu'ils sont petits par rapport à la référence mémorisée.
   * S'ils se répètent à la même hauteur, la référence ne correspond pas à ce mouvement : on les
   * compte finalement (voir maybeOverridePrior).
   */
  private pending: { event: RepEvent; ampFiltered: number }[] = [];

  constructor(private readonly options: DetectorOptions = {}) {
    this.dir = options.concentricDirection ?? 1;
    this.prior = options.referenceRomM && options.referenceRomM > 0 ? options.referenceRomM : null;
    this.reference = this.prior;
  }

  get referenceRomM() {
    return this.reference;
  }

  push(samples: AccelSample[]) {
    for (const s of samples) this.step(s);
  }

  /** Fin de série : une montée en cours, assez grande, est comptée. */
  flush() {
    if (this.mode === 'seekMax' && this.cand && this.lastBottom && this.cand.p - this.lastBottom.p >= this.hysteresis()) {
      this.confirmTop(this.cand);
    }
  }

  private hysteresis(): number {
    const recent = this.amplitudesFiltered.slice(-4).sort((a, b) => a - b);
    const tuning = this.options.tuning;
    // Avant la 1re rep : l'amplitude apprise en étalonnage, s'il y en a une.
    const typical = recent.length ? recent[Math.floor(recent.length / 2)] : tuning?.typicalFilteredM ?? 0;
    const ratio = tuning?.hysteresisRatio ?? CYCLE_SETTINGS.hysteresisRatio;
    const min = tuning?.minHysteresisM ?? CYCLE_SETTINGS.minHysteresisM;
    return Math.max(min, ratio * typical);
  }

  private step(sample: AccelSample) {
    const raw = this.filter.step(sample);
    const st: MotionState = { ...raw, v: raw.v * this.dir, p: raw.p * this.dir };
    this.buf.push(st);
    const cut = st.t - CYCLE_SETTINGS.bufferMs;
    if (this.buf[0].t < cut) this.buf.splice(0, Math.max(1, this.buf.findIndex((b) => b.t >= cut)));

    this.firstT ??= st.t;
    // Le filtre se stabilise : on ne cherche rien pendant les premiers instants.
    if (st.t - this.firstT < MOTION_SETTLE_MS) return;
    const h = this.hysteresis();
    const here: Extreme = { t: st.t, p: st.p };

    if (this.mode === 'start') {
      if (!this.runMin || st.p < this.runMin.p) this.runMin = here;
      if (!this.runMax || st.p > this.runMax.p) this.runMax = here;
      if (st.p - this.runMin.p >= h) {
        // On est parti d'en bas : la montée commence au point bas.
        this.lastBottom = this.runMin;
        this.mode = 'seekMax';
        this.cand = here;
      } else if (this.runMax.p - st.p >= h) {
        // On est parti d'en haut : la descente commence au point haut.
        this.lastTop = this.runMax;
        this.mode = 'seekMin';
        this.cand = here;
      }
      return;
    }

    if (this.mode === 'seekMax') {
      if (!this.cand || st.p >= this.cand.p) this.cand = here;
      const stillTop = Math.abs(st.v) < CYCLE_SETTINGS.topStillVelocity;
      if (stillTop) this.stillSince ??= st.t;
      else this.stillSince = null;
      const risen = this.lastBottom ? this.cand.p - this.lastBottom.p : 0;
      const pausedAtTop = this.stillSince !== null && st.t - this.stillSince >= CYCLE_SETTINGS.topPauseMs && risen >= h;
      if (this.cand.p - st.p >= h || pausedAtTop) {
        this.confirmTop(this.cand);
        this.mode = 'seekMin';
        this.cand = here;
        this.stillSince = null;
      }
      return;
    }

    // seekMin
    if (!this.cand || st.p <= this.cand.p) this.cand = here;
    if (st.p - this.cand.p >= h) {
      this.lastBottom = this.cand;
      this.mode = 'seekMax';
      this.cand = here;
      this.stillSince = null;
    }
  }

  private confirmTop(top: Extreme) {
    const bottom = this.lastBottom;
    if (!bottom) return;
    const prevTop = this.lastTop;
    this.lastTop = top;
    this.lastBottom = null;

    // Fenêtre un peu élargie : la vitesse filtrée est légèrement décalée par rapport à la position.
    const slice = this.buf.filter((b) => b.t >= bottom.t - 400 && b.t <= top.t + 400);
    if (slice.length < 3) return;
    let peakI = 0;
    for (let i = 1; i < slice.length; i++) if (slice[i].v > slice[peakI].v) peakI = i;
    const peakV = slice[peakI].v;
    // Durée de la montée : la plage continue autour du pic où la vitesse dépasse 20 % du pic. Le
    // filtre étale un peu le mouvement ; ce seuil compense, avec un biais régulier de ~+5 % corrigé
    // par VELOCITY_CALIBRATION (vérifié en simulation de 0,2 à 0,9 m/s, reps lentes ou rapides).
    let i0 = peakI, i1 = peakI;
    while (i0 > 0 && slice[i0 - 1].v >= peakV * TH) i0--;
    while (i1 < slice.length - 1 && slice[i1 + 1].v >= peakV * TH) i1++;
    const startT = slice[i0].t;
    const endT = slice[i1].t;
    const concentricMs = Math.max(1, endT - startT);
    const ampFiltered = top.p - bottom.p;
    const freq = Math.min(2, Math.max(0.08, 1000 / (2 * concentricMs)));
    const romM = ampFiltered / positionGainAt(freq);
    const meanVelocity = (romM / (concentricMs / 1000)) * VELOCITY_CALIBRATION;
    const peakVelocity = peakV / velocityGainAt(freq);

    const ref = this.reference;
    const romPercent = ref ? (romM / ref) * 100 : 100;
    let kind: 'rep' | 'partial' | 'ignored' = 'rep';
    let reason: string | undefined;
    if (concentricMs < CYCLE_SETTINGS.minConcentricMs) [kind, reason] = ['ignored', 'montée trop brève (choc)'];
    else if (concentricMs > CYCLE_SETTINGS.maxConcentricMs) [kind, reason] = ['ignored', 'montée trop lente'];
    else if (romM < CYCLE_SETTINGS.minRomM) [kind, reason] = ['ignored', 'déplacement trop petit'];
    else if (ref && romPercent < CYCLE_SETTINGS.ignorePercent) [kind, reason] = ['ignored', 'trop petit par rapport à tes reps'];
    else if (ref && !this.hadFullRep && romPercent < SETUP_PERCENT) [kind, reason] = ['ignored', 'geste de mise en place'];
    else if (ref && romPercent < CYCLE_SETTINGS.partialPercent) kind = 'partial';

    this.options.onPhase?.({ dir: 1, startMs: startT, endMs: endT });
    this.options.onVerdict?.({
      startMs: startT,
      endMs: endT,
      kind,
      reason,
      displacementM: round(romM),
      meanVelocity: round(meanVelocity),
      romPercent: ref ? Math.round(romPercent) : null,
    });
    const event: RepEvent = {
      index: 0,
      deviceTimeMs: Math.round(top.t),
      concentricMs: Math.round(concentricMs),
      eccentricMs: prevTop ? Math.round(Math.max(0, bottom.t - prevTop.t)) : 0,
      pauseMs: 0,
      meanVelocity: round(meanVelocity),
      peakVelocity: round(peakVelocity),
      romPercent: Math.round(Math.min(150, romPercent)),
      flags: kind === 'partial' ? REP_FLAGS.partial : 0,
      romM: round(romM),
      priorRomM: this.prior,
    };
    if (kind === 'ignored') {
      const byReference = reason === 'geste de mise en place' || reason === 'trop petit par rapport à tes reps';
      if (byReference && this.prior) {
        this.pending.push({ event, ampFiltered });
        if (this.pending.length > 8) this.pending.shift();
        this.maybeOverridePrior();
      }
      return;
    }
    this.accept(event, kind, ampFiltered);
  }

  private accept(event: RepEvent, kind: 'rep' | 'partial', ampFiltered: number) {
    this.count++;
    if (kind === 'rep') this.hadFullRep = true;
    this.amplitudesFiltered.push(ampFiltered);
    this.amplitudes.push(event.romM as number);
    this.options.onRep?.({ ...event, index: this.count });

    this.reference = referenceFor(this.amplitudes, this.prior);
    const confirmed = confirmedReference(this.amplitudes);
    if (confirmed !== null) this.options.onReference?.(round(confirmed));
  }

  /**
   * La référence mémorisée vient d'un autre mouvement (même nom d'exercice, capteur déplacé, autre
   * personne) : au moins 3 mouvements de même hauteur, tous nettement plus petits. On l'abandonne
   * pour cette série et on compte ces mouvements (le compteur rattrape d'un coup).
   */
  private maybeOverridePrior() {
    if (!this.prior) return;
    const all = [...this.amplitudes, ...this.pending.map((x) => x.event.romM as number)];
    const group = confirmedGroup(all);
    if (!group || group.size < OVERRIDE_GROUP_SIZE || group.median >= this.prior * SHORT_SET_RATIO) return;
    this.prior = null;
    this.reference = group.median;
    const waiting = this.pending.sort((a, b) => a.event.deviceTimeMs - b.event.deviceTimeMs);
    this.pending = [];
    for (const { event, ampFiltered } of waiting) {
      const romPercent = ((event.romM as number) / group.median) * 100;
      if (romPercent < CYCLE_SETTINGS.ignorePercent) continue;
      const kind = romPercent < CYCLE_SETTINGS.partialPercent ? 'partial' : 'rep';
      this.accept(
        { ...event, romPercent: Math.round(Math.min(150, romPercent)), flags: kind === 'partial' ? REP_FLAGS.partial : 0, priorRomM: null },
        kind,
        ampFiltered
      );
    }
  }
}
