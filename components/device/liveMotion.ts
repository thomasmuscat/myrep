/**
 * Mouvement de la charge en direct, pour l'affichage (courbe, jauge, profils de vitesse).
 *
 * La vitesse vient du même filtre que le comptage (MotionFilter) : accélération le long de la
 * gravité, dont la direction suit la rotation du boîtier, sans dérive. Avant, l'affichage avait son
 * propre calcul (gravité apprise seulement à l'arrêt) : dès que le boîtier tournait, la courbe
 * partait en biais et la jauge restait bloquée.
 *
 * La position aussi vient du filtre. Le « haut » de référence suit le point le plus haut atteint,
 * et se recale sur la position du moment à chaque arrêt en haut : chaque rep repart de son propre
 * haut, même si le filtre fait légèrement « glisser » la position pendant une pause.
 *
 * Coût : quelques opérations par mesure ; un tampon de 12 s à 100 Hz.
 */
import type { AccelSample } from './repDetector';
import { MotionFilter } from './motionFilter';

const BUFFER_MS = 12000;
const STILL_VELOCITY = 0.06; // m/s : en dessous (assez longtemps), la charge est à l'arrêt
const STILL_CONFIRM_MS = 200;
/** Immobile plus longtemps près du haut : on considère qu'on y est (efface un petit reste). */
const LONG_STILL_MS = 1200;
const MOVING_MS = 0.06; // m/s
/** Passe-haut de l'affichage (Hz) : plus doux que pour le comptage, pour garder la forme du mouvement. */
const DISPLAY_HIGH_PASS_HZ = 0.09;
/** Retour du « haut » vers 0 : la moitié de celui du filtre (compromis mesuré en simulation). */
const HIGH_PASS_RATE = 2 * Math.PI * DISPLAY_HIGH_PASS_HZ * 0.5;
/** Une rep complète apparaît à ~88 % de son amplitude réelle après filtrage (mesuré en simulation,
 * de 0,5 à 2 s de montée) : on en tient compte pour que la jauge arrive à 100 %. */
const DISPLAY_GAIN = 0.88;

export type MotionPhase = 'idle' | 'down' | 'bottom' | 'up' | 'top';

export interface MotionPoint {
  t: number;
  /** Position verticale estimée, m (référence arbitraire). */
  p: number;
  /** Point haut de référence à cet instant, m. */
  top: number;
  /** Vitesse verticale, m/s (positive = la charge monte). */
  v: number;
}

export interface LiveFrame {
  /** Profondeur sur la fenêtre, de la plus ancienne à la plus récente : 0 = point haut, 1 = amplitude complète. */
  depth: number[];
  /** Profondeur actuelle (0 = en haut, 1 = amplitude complète). */
  depthNow: number;
  velocity: number;
  phase: MotionPhase;
  /** Amplitude servant d'échelle, m. */
  scaleM: number;
}

export class LiveMotion {
  private filter = new MotionFilter({ highPassHz: DISPLAY_HIGH_PASS_HZ });
  private lastT: number | null = null;
  private top = 0;
  /** Dernière échelle utilisée par l'affichage, m (sert au recalage à l'arrêt). */
  private scaleHintM = 0.4;
  private stillSince: number | null = null;
  /** Sens du dernier vrai mouvement : -1 descente, 1 montée. */
  private lastMove: -1 | 0 | 1 = 0;
  private buf: MotionPoint[] = [];

  reset() {
    this.filter = new MotionFilter({ highPassHz: DISPLAY_HIGH_PASS_HZ });
    this.buf = [];
    this.lastT = null;
    this.top = 0;
    this.stillSince = null;
    this.lastMove = 0;
  }

  push(samples: AccelSample[]) {
    for (const s of samples) this.step(s);
    const cut = (this.lastT ?? 0) - BUFFER_MS;
    if (this.buf.length && this.buf[0].t < cut) {
      let i = 0;
      while (i < this.buf.length && this.buf[i].t < cut) i++;
      this.buf.splice(0, i);
    }
  }

  private step(s: AccelSample) {
    const { v, p } = this.filter.step(s);
    if (Math.abs(v) < STILL_VELOCITY) this.stillSince ??= s.t;
    else this.stillSince = null;
    const still = this.stillSince !== null && s.t - this.stillSince >= STILL_CONFIRM_MS;
    if (v > MOVING_MS * 2) this.lastMove = 1;
    else if (v < -MOVING_MS * 2) this.lastMove = -1;
    // Le passe-haut du filtre ramène doucement toute position immobile vers 0. Le « haut » de
    // référence subit le même retour, sinon une charge immobile en haut semblerait descendre.
    const dt = this.lastT === null ? 0 : Math.min(0.12, Math.max(0, (s.t - this.lastT) / 1000));
    this.top -= this.top * dt * HIGH_PASS_RATE;
    // Arrêt en haut (ou avant la série) : le haut, c'est ici. Sinon le haut suit le point le plus
    // haut atteint (montée sans pause, rep enchaînée).
    const longStill = still && s.t - (this.stillSince ?? s.t) >= LONG_STILL_MS && this.top - p < 0.35 * this.scaleHintM;
    if (this.buf.length === 0 || (still && this.lastMove !== -1) || longStill) this.top = p;
    else this.top = Math.max(this.top, p);
    this.lastT = s.t;
    this.buf.push({ t: s.t, p, top: this.top, v });
  }

  /** Vitesse verticale pendant la montée d'une rep (pour le récap), échantillonnée à ~50 Hz. */
  velocityTrace(endMs: number, durationMs: number): number[] {
    const start = endMs - durationMs;
    const out: number[] = [];
    let next = start;
    for (const pt of this.buf) {
      if (pt.t < start || pt.t > endMs) continue;
      if (pt.t >= next) {
        out.push(Math.max(0, pt.v));
        next += 20;
      }
    }
    return out;
  }

  /** Vue des `windowMs` dernières millisecondes, en `points` points, pour l'affichage. */
  frame(windowMs: number, points: number, referenceRomM: number | null): LiveFrame | null {
    if (!this.buf.length || this.lastT === null) return null;
    const end = this.lastT;
    const start = end - windowMs;
    let lo = Infinity;
    let hi = -Infinity;
    for (const pt of this.buf) {
      if (pt.t < start) continue;
      lo = Math.min(lo, pt.p);
      hi = Math.max(hi, pt.p);
    }
    const swing = hi - lo;
    const scaleM = referenceRomM && referenceRomM > 0 ? referenceRomM * DISPLAY_GAIN : Math.max(0.2, swing);
    this.scaleHintM = scaleM;
    const depth: number[] = [];
    let j = 0;
    for (let k = 0; k < points; k++) {
      const t = start + (k / (points - 1)) * windowMs;
      while (j < this.buf.length - 1 && this.buf[j + 1].t <= t) j++;
      const pt = this.buf[j];
      depth.push(pt.t > t ? 0 : clamp((pt.top - pt.p) / scaleM, 0, 1.25));
    }
    const last = this.buf[this.buf.length - 1];
    const depthNow = clamp((last.top - last.p) / scaleM, 0, 1.25);

    // Phase : en mouvement franc → montée / descente ; sinon en haut ou en bas selon la position.
    // (Avec le filtre, la vitesse ne retombe pas pile à 0 pendant une courte pause : on ne se fie
    // donc pas à elle seule pour dire « en haut ».)
    let phase: MotionPhase;
    if (swing < 0.05) phase = 'idle';
    else if (last.v > MOVING_MS * 2 && depthNow > 0.08) phase = 'up';
    else if (last.v < -MOVING_MS * 2 && depthNow < 0.92) phase = 'down';
    else if (depthNow < 0.2) phase = 'top';
    else if (depthNow > 0.6) phase = 'bottom';
    else phase = last.v >= 0 ? 'up' : 'down';
    return { depth, depthNow, velocity: Math.max(0, last.v), phase, scaleM };
  }
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
