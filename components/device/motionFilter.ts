/**
 * Filtre de mouvement commun au comptage et à l'affichage.
 *
 * Pourquoi : intégrer deux fois l'accélération (vitesse puis position) fait exploser la moindre
 * erreur. Avec le boîtier actuel (10 mesures/s, 16 mg de précision), 16 mg d'erreur donnent ~30 cm
 * de dérive en 2 s — l'amplitude d'une rep. On garde donc la double intégration, mais en ne
 * conservant que les fréquences d'un mouvement de musculation (≈ 0,1 à 3 Hz) :
 * 1. accélération verticale = composante le long de la gravité, avec une astuce : la DIRECTION de la
 *    gravité est suivie vite (0,4 s), sa FORCE lentement (6 s). Une accélération verticale ne change
 *    pas cette direction, donc la rep n'est pas « avalée », mais si le boîtier tourne (haltère qui
 *    pivote, barre qui roule, boîtier fixé de travers), la direction suit. Les mouvements
 *    horizontaux (reposer la barre, marcher) restent à l'écart. Une erreur de gravité devient une
 *    constante, retirée ensuite ;
 * 2. passe-bas 3 Hz : retire le bruit et les chocs ;
 * 3. vitesse = intégrale, puis passe-haut 0,12 Hz : la dérive ne s'accumule plus ;
 * 4. position = intégrale, puis passe-haut 0,12 Hz : une oscillation autour de 0, sans dérive.
 * Les passe-haut atténuent un peu les mouvements très lents : `gainAt` permet de corriger
 * l'amplitude d'une rep selon sa durée.
 */
import type { AccelSample } from './repDetector';

const G = 9.81;

export const MOTION_FILTER = {
  gravityTauS: 1.5,
  /** Suivi de la direction de la gravité (s) : assez vite pour suivre une rotation. */
  directionTauS: 0.4,
  lowPassHz: 3,
  highPassHz: 0.12,
  /** 'magnitude' : force totale − gravité (insensible à la rotation) ; 'projection' : composante le
   *  long de la gravité suivie en continu (insensible aux mouvements horizontaux). */
  mode: 'projection' as 'magnitude' | 'projection',
  /** Mesures servant seulement à apprendre la gravité, au tout début (ms). */
  warmupMs: 500,
};

/** Temps de stabilisation du filtre après le démarrage, pendant lequel on ne compte rien (ms). */
export const MOTION_SETTLE_MS = 1500;

export interface MotionState {
  t: number;
  /** Accélération verticale filtrée (m/s²), positive vers le haut. */
  a: number;
  /** Vitesse verticale filtrée (m/s). */
  v: number;
  /** Position verticale filtrée (m), oscille autour de 0. */
  p: number;
}

/** Gain combiné des deux passe-haut pour un mouvement de fréquence f (Hz), sur la position. */
export function positionGainAt(frequencyHz: number, fc: number = MOTION_FILTER.highPassHz): number {
  const f2 = frequencyHz * frequencyHz;
  return f2 / (f2 + fc * fc);
}

/** Gain du passe-haut de vitesse pour un mouvement de fréquence f (Hz). */
export function velocityGainAt(frequencyHz: number, fc: number = MOTION_FILTER.highPassHz): number {
  return frequencyHz / Math.sqrt(frequencyHz * frequencyHz + fc * fc);
}

export class MotionFilter {
  /** Passe-haut (Hz) : par défaut celui du comptage ; l'affichage peut en prendre un plus doux. */
  private readonly highPassHz: number;
  constructor(options: { highPassHz?: number } = {}) {
    this.highPassHz = options.highPassHz ?? MOTION_FILTER.highPassHz;
  }

  private gMag: number | null = null;
  private gVec: [number, number, number] | null = null;
  private startT: number | null = null;
  private warm: number[] = [];
  private lastT: number | null = null;
  private a1 = 0;
  private a2 = 0;
  private vRaw = 0;
  private vPrevRaw = 0;
  private v = 0;
  private pRaw = 0;
  private pPrevRaw = 0;
  private p = 0;

  reset() {
    this.gMag = null;
    this.gVec = null;
    this.startT = null;
    this.warm = [];
    this.lastT = null;
    this.a1 = this.a2 = this.vRaw = this.vPrevRaw = this.v = this.pRaw = this.pPrevRaw = this.p = 0;
  }

  step(s: AccelSample): MotionState {
    const mag = Math.hypot(s.x, s.y, s.z);
    this.startT ??= s.t;
    // Démarrage : la gravité de départ est la moyenne de la première demi-seconde (une seule
    // mesure à 16 mg près créerait un faux mouvement).
    if (s.t - this.startT < MOTION_FILTER.warmupMs) {
      this.warm.push(mag);
      this.gMag = this.warm.reduce((a, b) => a + b, 0) / this.warm.length;
      const n = this.warm.length;
      this.gVec = this.gVec ? [this.gVec[0] + (s.x - this.gVec[0]) / n, this.gVec[1] + (s.y - this.gVec[1]) / n, this.gVec[2] + (s.z - this.gVec[2]) / n] : [s.x, s.y, s.z];
      this.lastT = s.t;
      return { t: s.t, a: 0, v: 0, p: 0 };
    }
    this.gMag ??= mag || 1;
    const dt = this.lastT === null ? 0.01 : Math.min(0.1, Math.max(0.001, (s.t - this.lastT) / 1000));
    this.lastT = s.t;

    // 1. Gravité : moyenne glissante lente de la force totale (1 g au repos).
    let aVert: number;
    if (MOTION_FILTER.mode === 'magnitude') {
      const kg = dt / (MOTION_FILTER.gravityTauS * 4 + dt);
      this.gMag += (mag - this.gMag) * kg;
      aVert = (mag - this.gMag) * G;
    } else {
      // Direction de la gravité suivie VITE (elle suit la rotation du boîtier ; une accélération
      // verticale ne change pas cette direction, donc la rep n'est pas « avalée »), et force de la
      // gravité suivie LENTEMENT.
      this.gVec ??= [s.x, s.y, s.z];
      const g = this.gVec;
      const kd = dt / (MOTION_FILTER.directionTauS + dt);
      g[0] += (s.x - g[0]) * kd;
      g[1] += (s.y - g[1]) * kd;
      g[2] += (s.z - g[2]) * kd;
      const gn = Math.hypot(g[0], g[1], g[2]) || 1;
      const along = (s.x * g[0] + s.y * g[1] + s.z * g[2]) / gn;
      const km = dt / (MOTION_FILTER.gravityTauS * 4 + dt);
      this.gMag += (along - this.gMag) * km;
      aVert = (along - this.gMag) * G;
    }

    // 2. Passe-bas d'ordre 2 (deux pôles identiques).
    const kl = 1 - Math.exp(-2 * Math.PI * MOTION_FILTER.lowPassHz * dt);
    this.a1 += (aVert - this.a1) * kl;
    this.a2 += (this.a1 - this.a2) * kl;

    // 3 et 4. Intégrations suivies chacune d'un passe-haut du 1er ordre.
    const rc = 1 / (2 * Math.PI * this.highPassHz);
    const alpha = rc / (rc + dt);
    this.vPrevRaw = this.vRaw;
    this.vRaw += this.a2 * dt;
    this.v = alpha * (this.v + this.vRaw - this.vPrevRaw);
    this.pPrevRaw = this.pRaw;
    this.pRaw += this.v * dt;
    this.p = alpha * (this.p + this.pRaw - this.pPrevRaw);

    return { t: s.t, a: this.a2, v: this.v, p: this.p };
  }
}
