/**
 * Mouvement de la charge en direct, pour l'affichage (courbe, jauge, profils de vitesse).
 *
 * Le comptage, lui, reste fait par RepDetector (plus précis mais avec ~0,7 s de retard). Ici on veut
 * une estimation immédiate et légère :
 * - gravité apprise quand le capteur est immobile ;
 * - accélération verticale filtrée (passe-bas 5 Hz) ;
 * - vitesse intégrée, remise à zéro dès que le capteur est immobile (ZUPT), avec une légère fuite
 *   pour ne pas dériver ;
 * - position intégrée, recalée sur 0 à chaque arrêt en haut, et affichée par rapport au point haut
 *   des dernières secondes.
 *
 * Coût : quelques opérations par mesure ; un tampon de 12 s à 100 Hz.
 */
import type { AccelSample } from './repDetector';

const G = 9.81;
const BUFFER_MS = 12000;
const STILL_G = 0.025; // écart à 1 g en dessous duquel le capteur est « immobile »
const STILL_CONFIRM_MS = 250;
const VELOCITY_LEAK_S = 8;
const POSITION_LEAK_S = 20;
const MOVING_MS = 0.05; // m/s

export type MotionPhase = 'idle' | 'down' | 'bottom' | 'up' | 'top';

export interface MotionPoint {
  t: number;
  /** Position verticale estimée, m (référence arbitraire). */
  p: number;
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
  private g: [number, number, number] | null = null;
  private gMag = 1;
  private aLP = 0;
  private v = 0;
  private p = 0;
  private lastT: number | null = null;
  private stillSince: number | null = null;
  private buf: MotionPoint[] = [];
  /** Sens du dernier vrai mouvement : -1 descente, 1 montée. Sert à dire « en bas » / « en haut » à l'arrêt. */
  private lastMove: -1 | 0 | 1 = 0;
  /** Vrai dès que la charge s'est arrêtée en haut après une montée : le point haut est alors 0. */
  private anchoredTop = false;

  reset() {
    this.v = 0;
    this.p = 0;
    this.aLP = 0;
    this.buf = [];
    this.lastT = null;
    this.lastMove = 0;
    this.anchoredTop = false;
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
    const mag = Math.hypot(s.x, s.y, s.z);
    if (!this.g) {
      this.g = [s.x, s.y, s.z];
      this.gMag = mag || 1;
    }
    const dt = this.lastT === null ? 0 : Math.min(0.05, Math.max(0, (s.t - this.lastT) / 1000));
    this.lastT = s.t;

    const calm = Math.abs(mag - this.gMag) < STILL_G;
    if (calm) this.stillSince ??= s.t;
    else this.stillSince = null;
    const still = this.stillSince !== null && s.t - this.stillSince >= STILL_CONFIRM_MS;

    if (still) {
      // Gravité suivie lentement, uniquement à l'arrêt.
      const k = 0.05;
      this.g = [this.g[0] + (s.x - this.g[0]) * k, this.g[1] + (s.y - this.g[1]) * k, this.g[2] + (s.z - this.g[2]) * k];
      this.gMag = Math.hypot(...this.g) || 1;
    }

    const [gx, gy, gz] = this.g;
    const a = (((s.x * gx + s.y * gy + s.z * gz) / this.gMag) - this.gMag) * G;
    this.aLP += (a - this.aLP) * Math.min(1, dt * 2 * Math.PI * 5);

    if (still) this.v *= 0.7;
    else this.v += this.aLP * dt;
    this.v -= (this.v * dt) / VELOCITY_LEAK_S;
    this.p += this.v * dt;
    this.p -= (this.p * dt) / POSITION_LEAK_S;
    // À l'arrêt en haut (ou avant la série) : la charge est revenue au même point → on recale la
    // position sur 0, ce qui efface la dérive accumulée pendant la rep.
    if (still && this.lastMove !== -1) {
      this.p *= 0.85;
      if (this.lastMove === 1) this.anchoredTop = true;
    }

    if (this.v > MOVING_MS * 2) this.lastMove = 1;
    else if (this.v < -MOVING_MS * 2) this.lastMove = -1;
    this.buf.push({ t: s.t, p: this.p, v: this.v });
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
    // Point haut = 90e percentile (et non le maximum) : un petit dépassement en fin de montée ne
    // décale pas toute la courbe.
    const inWindow: number[] = [];
    for (const pt of this.buf) if (pt.t >= start) inWindow.push(pt.p);
    inWindow.sort((a, b) => a - b);
    // Exercice qui repart d'en haut (squat, développé…) : le haut est le point recalé, 0. Sinon
    // (soulevé de terre, départ en bas) : le haut habituel de la fenêtre.
    const top = this.anchoredTop ? 0 : inWindow[Math.floor((inWindow.length - 1) * 0.9)];
    const bottom = inWindow[0];
    const scaleM = referenceRomM && referenceRomM > 0 ? referenceRomM : Math.max(0.25, top - bottom);
    const depth: number[] = [];
    let j = 0;
    for (let k = 0; k < points; k++) {
      const t = start + (k / (points - 1)) * windowMs;
      while (j < this.buf.length - 1 && this.buf[j + 1].t <= t) j++;
      const pt = this.buf[j];
      depth.push(pt.t > t ? 0 : clamp((top - pt.p) / scaleM, 0, 1.25));
    }
    const last = this.buf[this.buf.length - 1];
    const depthNow = clamp((top - last.p) / scaleM, 0, 1.25);
    let phase: MotionPhase;
    if (last.v > MOVING_MS) phase = 'up';
    else if (last.v < -MOVING_MS) phase = 'down';
    else if (top - bottom < 0.05) phase = 'idle';
    else phase = this.lastMove === -1 ? 'bottom' : 'top';
    return { depth, depthNow, velocity: Math.max(0, last.v), phase, scaleM };
  }
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
