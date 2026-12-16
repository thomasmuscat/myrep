/**
 * Analyse d'une série à partir des répétitions mesurées par le boîtier.
 * Formules standard de l'entraînement basé sur la vitesse (VBT).
 */
import { referenceFor } from './amplitudeReference';
import { DETECTOR_SETTINGS } from './repDetector';
import { calculateAmplitudeFactor, calculateMPIScores, calculateRegularityFactor } from '../mpiFormulas';
import { REP_FLAGS, parseTempo, tempoAdherence, type RepEvent } from './protocol';
import type { TransportKind } from './types';

const G = 9.81;

export interface SetSensorSummary {
  source: TransportKind;
  reps: number;
  /** Vitesse moyenne concentrique de la série (m/s). */
  meanVelocity: number;
  /** Meilleure vitesse moyenne d'une rep (m/s). */
  bestVelocity: number;
  peakVelocity: number;
  /** Perte de vitesse entre la meilleure rep et la dernière (%) — indicateur de fatigue. */
  velocityLossPercent: number;
  /** Amplitude moyenne (% de la calibration). */
  romPercent: number;
  /** Respect du tempo cible (0–100), null si aucun tempo n'est défini. */
  tempoScore: number | null;
  /** Puissance mécanique moyenne de la charge (W) = m · g · v. */
  powerW: number;
  /** Qualité d'exécution 0–100 (amplitude, régularité, tempo, défauts). */
  quality: number;
  partialReps: number;
  bounceReps: number;
  swayReps: number;
  /** Durées moyennes des phases (s). */
  eccentricS: number;
  concentricS: number;
  /** Power Index de la série (null sans poids de corps). */
  mpi: { basic: number; advanced: number } | null;
  repVelocities: number[];
}

export interface LiveMetrics {
  velocity: number;
  power: number;
  quality: number;
  fatigue: number;
}

/**
 * Fin de série : on reclasse toutes les reps avec la référence de la série entière (2 reps de même
 * hauteur au minimum). Pendant la série, les premières reps ont été jugées avec moins d'information.
 */
export function finalizeSetEvents(events: RepEvent[]): RepEvent[] {
  const amplitudes = events.map((e) => e.romM).filter((a): a is number => typeof a === 'number' && a > 0);
  if (amplitudes.length !== events.length) return events; // reps comptées par le boîtier lui-même
  const reference = referenceFor(amplitudes, events[0]?.priorRomM ?? null);
  if (!reference) return events;
  return events.map((e) => {
    const romPercent = Math.round(Math.min(150, ((e.romM as number) / reference) * 100));
    const partial = romPercent < DETECTOR_SETTINGS.partialPercent;
    return { ...e, romPercent, flags: partial ? e.flags | REP_FLAGS.partial : e.flags & ~REP_FLAGS.partial };
  });
}

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

export function analyzeSet(
  events: RepEvent[],
  options: { loadKg: number; tempo?: string | null; bodyWeightKg?: number | null; source: TransportKind }
): SetSensorSummary | null {
  if (events.length === 0) return null;
  events = finalizeSetEvents(events);

  const velocities = events.map((e) => e.meanVelocity);
  const meanVelocity = avg(velocities);
  const bestVelocity = Math.max(...velocities);
  const last = velocities[velocities.length - 1];
  const velocityLossPercent = bestVelocity > 0 ? Math.max(0, ((bestVelocity - last) / bestVelocity) * 100) : 0;
  const romPercent = avg(events.map((e) => e.romPercent));

  const tempo = parseTempo(options.tempo);
  const tempoScore = tempo ? Math.round(avg(events.map((e) => tempoAdherence(e, tempo)))) : null;

  const count = (flag: number) => events.filter((e) => (e.flags & flag) !== 0).length;
  const partialReps = count(REP_FLAGS.partial);
  const bounceReps = count(REP_FLAGS.bounce);
  const swayReps = count(REP_FLAGS.sway);

  const amplitudeFactor = calculateAmplitudeFactor(romPercent);
  const regularityFactor = calculateRegularityFactor(velocities);
  const defects = (partialReps + bounceReps + swayReps) / events.length;
  const components = [amplitudeFactor, regularityFactor, ...(tempoScore !== null ? [tempoScore / 100] : [])];
  const quality = Math.round(Math.max(0, avg(components) - defects * 0.3) * 100);

  const mpi = options.bodyWeightKg && options.loadKg > 0
    ? calculateMPIScores({
        loadKg: options.loadKg,
        avgConcentricVelocity: meanVelocity,
        bodyWeightKg: options.bodyWeightKg,
        amplitudeFactor,
        regularityFactor,
      })
    : null;

  return {
    source: options.source,
    reps: events.length,
    meanVelocity: round(meanVelocity, 3),
    bestVelocity: round(bestVelocity, 3),
    peakVelocity: round(Math.max(...events.map((e) => e.peakVelocity)), 3),
    velocityLossPercent: Math.round(velocityLossPercent),
    romPercent: Math.round(romPercent),
    tempoScore,
    powerW: Math.round(options.loadKg * G * meanVelocity),
    quality,
    partialReps,
    bounceReps,
    swayReps,
    eccentricS: round(avg(events.map((e) => e.eccentricMs)) / 1000, 1),
    concentricS: round(avg(events.map((e) => e.concentricMs)) / 1000, 1),
    mpi,
    repVelocities: velocities.map((v) => round(v, 3)),
  };
}

/** Mesures affichées en direct pendant la série. */
export function liveMetricsFrom(events: RepEvent[], loadKg: number, tempo?: string | null): LiveMetrics | null {
  const summary = analyzeSet(events, { loadKg, tempo, source: 'ble' });
  if (!summary) return null;
  const lastVelocity = events[events.length - 1].meanVelocity;
  return {
    velocity: lastVelocity,
    power: Math.round(loadKg * G * lastVelocity),
    quality: summary.quality,
    fatigue: summary.velocityLossPercent,
  };
}

const round = (value: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};
