/**
 * Générateur de données brutes d'accéléromètre réalistes, pour le simulateur et les tests.
 *
 * On décrit une série (répétitions, demi-reps, pauses, mouvements parasites) et on obtient ce
 * qu'un accéléromètre fixé sur la barre mesurerait : gravité (boîtier légèrement penché), biais
 * du capteur, bruit, vibrations. L'algorithme de détection est ainsi testé de bout en bout,
 * sans matériel, avec une « vérité » connue.
 */
import type { AccelSample } from './repDetector';

export interface RepSpec {
  kind: 'rep';
  /** Amplitude du mouvement (m). */
  amplitudeM: number;
  /** Durée de la descente et de la montée (s). */
  eccentricS: number;
  concentricS: number;
  /** Pause en bas (s) ; 0 avec rebond = rebond. */
  bottomPauseS?: number;
  bounce?: boolean;
  /** Pause en haut, après la rep (s). */
  topPauseS?: number;
  /** Balancement latéral (m). */
  swayM?: number;
}

export interface ParasiteSpec {
  kind: 'walk' | 'rerack' | 'adjust';
  durationS: number;
}

export interface RestSpec {
  kind: 'rest';
  durationS: number;
}

export type SegmentSpec = RepSpec | ParasiteSpec | RestSpec;

export interface SignalOptions {
  rateHz?: number;
  /** Inclinaison du boîtier sur la barre (degrés). */
  tiltDeg?: number;
  /** Bruit du capteur (g). */
  noiseG?: number;
  /** Biais du capteur (g, sur chaque axe). */
  biasG?: number;
  /** -1 si l'effort fait descendre le boîtier. */
  concentricDirection?: 1 | -1;
  seed?: number;
}

/** Générateur pseudo-aléatoire reproductible (les tests donnent toujours le même résultat). */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 0xffffffff;
  };
}

/** Accélération d'une rampe douce de position (demi-cosinus) d'amplitude a sur une durée T, au temps t. */
const cosineAccel = (a: number, T: number, t: number) => ((a * Math.PI * Math.PI) / (2 * T * T)) * Math.cos((Math.PI * t) / T);

/**
 * Génère les mesures brutes (en g) et la vérité terrain : une entrée par segment de type « rep »
 * avec sa vitesse moyenne concentrique réelle.
 */
export function generateSignal(segments: SegmentSpec[], options: SignalOptions = {}) {
  const rate = options.rateHz ?? 100;
  const dt = 1 / rate;
  const random = rng(options.seed ?? 42);
  const gauss = () => {
    const u = Math.max(1e-9, random());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  };
  const tilt = ((options.tiltDeg ?? 12) * Math.PI) / 180;
  const noise = options.noiseG ?? 0.006; // bruit typique d'un accéléromètre MEMS à 100 Hz
  const bias = options.biasG ?? 0.01;
  const dir = options.concentricDirection ?? 1;

  // Axes du boîtier : « haut » penché de `tilt` vers x ; horizontal = x' (perpendiculaire).
  const up: [number, number, number] = [Math.sin(tilt), 0, Math.cos(tilt)];
  const side: [number, number, number] = [Math.cos(tilt), 0, -Math.sin(tilt)];
  const fwd: [number, number, number] = [0, 1, 0];

  const samples: AccelSample[] = [];
  const truth: { meanVelocity: number; amplitudeM: number; partial: boolean; endMs: number }[] = [];
  let t = 0;

  const emit = (vertMs2: number, sideMs2 = 0, fwdMs2 = 0) => {
    const vert = (vertMs2 * dir) / 9.81 + 1; // en g, gravité comprise
    const s = sideMs2 / 9.81;
    const f = fwdMs2 / 9.81;
    samples.push({
      t: Math.round(t * 1000),
      x: up[0] * vert + side[0] * s + fwd[0] * f + bias + noise * gauss(),
      y: up[1] * vert + side[1] * s + fwd[1] * f + bias + noise * gauss(),
      z: up[2] * vert + side[2] * s + fwd[2] * f + bias + noise * gauss(),
    });
    t += dt;
  };
  const hold = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * rate); i++) emit(0);
  };

  const maxAmplitude = Math.max(0.01, ...segments.filter((s): s is RepSpec => s.kind === 'rep').map((s) => s.amplitudeM));

  for (const seg of segments) {
    if (seg.kind === 'rest') {
      hold(seg.durationS);
    } else if (seg.kind === 'rep') {
      const sway = seg.swayM ?? 0;
      // Descente (excentrique). Avec rebond, la barre arrive en bas encore lancée (80 % de la
      // descente) et repart aussitôt : forte accélération très brève au retournement.
      const ne = Math.round(seg.eccentricS * rate * (seg.bounce ? 0.8 : 1));
      for (let i = 0; i < ne; i++) {
        const tt = (i + 0.5) * dt;
        emit(-cosineAccel(seg.amplitudeM, seg.eccentricS, tt), sway ? cosineAccel(sway, seg.eccentricS, tt) : 0);
      }
      if (seg.bounce) {
        const arrival = ((seg.amplitudeM * Math.PI) / (2 * seg.eccentricS)) * Math.sin(0.8 * Math.PI);
        const n = Math.round(0.06 * rate);
        for (let i = 0; i < n; i++) emit(arrival / (n * dt));
      } else {
        hold(seg.bottomPauseS ?? 0.15);
      }
      // Montée (concentrique)
      const nc = Math.round(seg.concentricS * rate);
      for (let i = 0; i < nc; i++) {
        const tt = (i + 0.5) * dt; // échantillonnage au milieu : la vitesse revient exactement à 0
        emit(cosineAccel(seg.amplitudeM, seg.concentricS, tt), sway ? -cosineAccel(sway, seg.concentricS, tt) : 0);
      }
      truth.push({
        meanVelocity: seg.amplitudeM / seg.concentricS,
        amplitudeM: seg.amplitudeM,
        partial: seg.amplitudeM < maxAmplitude * 0.8,
        endMs: Math.round(t * 1000),
      });
      hold(seg.topPauseS ?? 0.4);
    } else {
      const n = Math.round(seg.durationS * rate);
      for (let i = 0; i < n; i++) {
        const tt = (i + 0.5) * dt; // échantillonnage au milieu : la vitesse revient exactement à 0
        if (seg.kind === 'walk') {
          // Pas : balancement avant/arrière et petits rebonds verticaux (2 Hz).
          emit(0.6 * Math.sin(2 * Math.PI * 2 * tt), 0.8 * Math.sin(2 * Math.PI * tt), 2.5 * Math.sin(2 * Math.PI * 2 * tt + 0.5));
        } else if (seg.kind === 'rerack') {
          // Reposer la barre : grand déplacement horizontal, petit mouvement vertical.
          emit(cosineAccel(0.03, seg.durationS, tt), 0, cosineAccel(0.35, seg.durationS, tt));
        } else {
          // Ajuster sa prise : secousses brèves et petites.
          emit(1.5 * Math.sin(2 * Math.PI * 6 * tt), 1.2 * Math.sin(2 * Math.PI * 5 * tt));
        }
      }
      hold(0.3);
    }
  }
  return { samples, truth };
}
