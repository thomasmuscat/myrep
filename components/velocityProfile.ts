/**
 * Ce que la vitesse de la barre révèle sur la durée, à partir de l'historique.
 *
 * Chaque série mesurée par le boîtier est enregistrée avec sa charge et la vitesse de sa
 * meilleure rep (`workout_history.exercises[].performed_sets[].sensor`). Avec ces points :
 * - le PROFIL CHARGE-VITESSE d'un exercice : plus c'est lourd, plus la barre monte lentement,
 *   de façon presque linéaire ;
 * - le 1RM ESTIMÉ : la charge à laquelle la droite atteint la vitesse d'une rep maximale
 *   (vitesse minimale propre à chaque exercice), sans jamais tenter son max ;
 * - la FORCE À CHARGE ÉGALE : la vitesse ramenée à une même charge, semaine après semaine.
 *   Si elle monte, tu es plus fort ;
 * - la FORME DU JOUR : la dernière séance comparée à ce que ton profil prévoyait.
 * Les séances au simulateur ne sont jamais prises en compte.
 */
import type { WorkoutHistory } from './WorkoutStorage';

export interface VelocityPoint {
  exercise: string;
  date: string;
  loadKg: number;
  /** Vitesse moyenne de la meilleure rep de la série (m/s). */
  velocity: number;
  partialReps: number;
  velocityLossPercent: number;
  reps: number;
  historyId: string;
}

export interface LoadVelocityProfile {
  slope: number; // m/s par kg (négatif)
  intercept: number; // m/s à 0 kg
  points: { loadKg: number; velocity: number }[];
  r2: number;
  residualSd: number;
}

const DAY = 86_400_000;
export const normalizeExercise = (name: string) => name.trim().toLowerCase();

/** Vitesse d'une rep maximale (m/s), d'après la littérature VBT. */
export function minimalVelocity(exercise: string): number {
  const n = normalizeExercise(exercise);
  if (/couch|bench|développé incliné|incline/.test(n)) return 0.17;
  if (/terre|deadlift|sdt/.test(n)) return 0.15;
  if (/squat|presse|fente|leg press/.test(n)) return 0.3;
  if (/militaire|épaule|overhead|press/.test(n)) return 0.19;
  if (/tirage|rowing|row|traction|pull/.test(n)) return 0.4;
  return 0.25;
}

/** Toutes les séries mesurées par le vrai boîtier, de la plus ancienne à la plus récente. */
export function velocityPoints(history: WorkoutHistory[]): VelocityPoint[] {
  const points: VelocityPoint[] = [];
  for (const entry of history) {
    for (const ex of entry.exercises ?? []) {
      for (const set of ex.performed_sets ?? []) {
        const s = set.sensor;
        if (!s || s.source === 'simulator' || !(set.weight > 0) || !(s.bestVelocity > 0)) continue;
        points.push({
          exercise: ex.name,
          date: set.completedAt || entry.date,
          loadKg: set.weight,
          velocity: s.bestVelocity,
          partialReps: s.partialReps ?? 0,
          velocityLossPercent: s.velocityLossPercent ?? 0,
          reps: set.reps,
          historyId: entry.id,
        });
      }
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** Exercices qui ont des mesures, du plus mesuré au moins mesuré. */
export function measuredExercises(points: VelocityPoint[]): string[] {
  const counts = new Map<string, { name: string; n: number }>();
  for (const p of points) {
    const key = normalizeExercise(p.exercise);
    const c = counts.get(key) ?? { name: p.exercise, n: 0 };
    c.n++;
    counts.set(key, c);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).map((c) => c.name);
}

const forExercise = (points: VelocityPoint[], exercise: string) =>
  points.filter((p) => normalizeExercise(p.exercise) === normalizeExercise(exercise));

function fit(points: { loadKg: number; velocity: number }[]): LoadVelocityProfile | null {
  const n = points.length;
  if (n < 3) return null;
  const loads = points.map((p) => p.loadKg);
  const minL = Math.min(...loads), maxL = Math.max(...loads);
  // Il faut des charges assez différentes pour tracer une droite fiable.
  if (maxL - minL < Math.max(5, maxL * 0.1)) return null;
  const mx = loads.reduce((s, x) => s + x, 0) / n;
  const my = points.reduce((s, p) => s + p.velocity, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const p of points) {
    sxy += (p.loadKg - mx) * (p.velocity - my);
    sxx += (p.loadKg - mx) ** 2;
    syy += (p.velocity - my) ** 2;
  }
  const slope = sxy / sxx;
  if (!(slope < 0)) return null;
  const intercept = my - slope * mx;
  const residuals = points.map((p) => p.velocity - (intercept + slope * p.loadKg));
  const sse = residuals.reduce((s, r) => s + r * r, 0);
  return {
    slope,
    intercept,
    points: points.map((p) => ({ loadKg: p.loadKg, velocity: p.velocity })),
    r2: syy > 0 ? 1 - sse / syy : 0,
    residualSd: Math.sqrt(sse / Math.max(1, n - 2)),
  };
}

/** Profil charge-vitesse récent (6 semaines par défaut) d'un exercice. */
export function loadVelocityProfile(points: VelocityPoint[], exercise: string, now = new Date(), days = 42): LoadVelocityProfile | null {
  const since = now.getTime() - days * DAY;
  return fit(forExercise(points, exercise).filter((p) => new Date(p.date).getTime() >= since));
}

export interface OneRmEstimate {
  kg: number;
  /** Incertitude approximative (kg). */
  errorKg: number;
  minimalVelocity: number;
  sets: number;
}

const roundTo = (x: number, step: number) => Math.round(x / step) * step;

/** 1RM estimé : charge à laquelle la vitesse tombe à celle d'une rep maximale. */
export function estimateOneRm(points: VelocityPoint[], exercise: string, now = new Date()): OneRmEstimate | null {
  const profile = loadVelocityProfile(points, exercise, now);
  if (!profile) return null;
  const mvt = minimalVelocity(exercise);
  const raw = (mvt - profile.intercept) / profile.slope;
  const heaviest = Math.max(...profile.points.map((p) => p.loadKg));
  if (!Number.isFinite(raw)) return null;
  const kg = Math.min(Math.max(raw, heaviest), heaviest * 2);
  return {
    kg: roundTo(kg, 0.5),
    errorKg: Math.max(1, roundTo(profile.residualSd / Math.abs(profile.slope), 0.5)),
    minimalVelocity: mvt,
    sets: profile.points.length,
  };
}

export interface StrengthTrend {
  referenceLoadKg: number;
  /** Une valeur par semaine (la plus ancienne d'abord), null sans mesure cette semaine-là. */
  weekly: (number | null)[];
  /** Évolution entre la première et la dernière semaine mesurées (%), null si une seule. */
  gainPercent: number | null;
}

/** Vitesse ramenée à une même charge, semaine par semaine (8 semaines par défaut). */
export function strengthTrend(points: VelocityPoint[], exercise: string, now = new Date(), weeks = 8): StrengthTrend | null {
  const since = now.getTime() - weeks * 7 * DAY;
  const sets = forExercise(points, exercise).filter((p) => new Date(p.date).getTime() >= since);
  if (sets.length < 2) return null;
  const loads = sets.map((p) => p.loadKg).sort((a, b) => a - b);
  const ref = roundTo(loads[Math.floor(loads.length / 2)], 2.5);
  const profile = fit(sets);
  const buckets: number[][] = Array.from({ length: weeks }, () => []);
  for (const p of sets) {
    const ageWeeks = Math.floor((now.getTime() - new Date(p.date).getTime()) / (7 * DAY));
    const index = weeks - 1 - Math.min(weeks - 1, Math.max(0, ageWeeks));
    if (profile) buckets[index].push(p.velocity + profile.slope * (ref - p.loadKg));
    else if (Math.abs(p.loadKg - ref) <= ref * 0.05) buckets[index].push(p.velocity);
  }
  const weekly = buckets.map((b) => (b.length ? Math.round((b.reduce((s, v) => s + v, 0) / b.length) * 1000) / 1000 : null));
  const measured = weekly.filter((v): v is number => v !== null);
  if (!measured.length) return null;
  const gainPercent = measured.length >= 2 ? Math.round(((measured[measured.length - 1] - measured[0]) / measured[0]) * 100) : null;
  return { referenceLoadKg: ref, weekly, gainPercent };
}

export interface Readiness {
  /** Écart moyen entre la vitesse mesurée et celle prévue par le profil (%). */
  percent: number;
  date: string;
  sets: number;
}

/** Forme de la dernière séance : plus rapide (+) ou plus lente (−) que ton profil habituel. */
export function lastSessionReadiness(points: VelocityPoint[], now = new Date()): Readiness | null {
  if (!points.length) return null;
  const lastId = points[points.length - 1].historyId;
  const session = points.filter((p) => p.historyId === lastId);
  const before = points.filter((p) => p.historyId !== lastId);
  const deviations: number[] = [];
  for (const p of session) {
    const profile = loadVelocityProfile(before, p.exercise, now, 56);
    if (!profile) continue;
    const expected = profile.intercept + profile.slope * p.loadKg;
    if (expected > 0.05) deviations.push((p.velocity - expected) / expected);
  }
  if (!deviations.length) return null;
  return {
    percent: Math.round((deviations.reduce((s, d) => s + d, 0) / deviations.length) * 100),
    date: session[0].date,
    sets: deviations.length,
  };
}
