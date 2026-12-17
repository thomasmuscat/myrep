/**
 * Calculs de statistiques partagés par l'accueil, l'historique et les trophées.
 *
 * Avant la refonte, chaque écran recalculait ses propres totaux (parfois à partir
 * des valeurs PRÉVUES et non réalisées), ce qui produisait des chiffres différents
 * d'un écran à l'autre. Toute statistique d'entraînement doit passer par ce module.
 */
import type { HistoryExercise, WorkoutHistory } from './WorkoutStorage';

/** Répétitions réellement effectuées (ou prévues pour les anciennes entrées sans détail). */
export const exerciseReps = (ex: HistoryExercise): number =>
  ex.performed_sets?.length
    ? ex.performed_sets.reduce((sum, s) => sum + s.reps, 0)
    : ex.sets * ex.reps;

/** Tonnage (kg) = Σ répétitions × charge. */
export const exerciseVolume = (ex: HistoryExercise): number =>
  ex.performed_sets?.length
    ? ex.performed_sets.reduce((sum, s) => sum + s.reps * s.weight, 0)
    : ex.sets * ex.reps * ex.weight;

export const exerciseSets = (ex: HistoryExercise): number =>
  ex.performed_sets?.length ?? ex.sets;

export const exerciseMaxWeight = (ex: HistoryExercise): number =>
  ex.performed_sets?.length ? Math.max(...ex.performed_sets.map((s) => s.weight)) : ex.weight;

export interface HistorySummary {
  workouts: number;
  exercises: number;
  sets: number;
  reps: number;
  volumeKg: number;
  minutes: number;
  maxWeight: number;
}

export const summarizeHistory = (history: WorkoutHistory[]): HistorySummary =>
  history.reduce<HistorySummary>(
    (acc, entry) => {
      acc.workouts += 1;
      acc.minutes += entry.duration;
      acc.exercises += entry.exercises.length;
      entry.exercises.forEach((ex) => {
        acc.sets += exerciseSets(ex);
        acc.reps += exerciseReps(ex);
        acc.volumeKg += exerciseVolume(ex);
        acc.maxWeight = Math.max(acc.maxWeight, exerciseMaxWeight(ex));
      });
      return acc;
    },
    { workouts: 0, exercises: 0, sets: 0, reps: 0, volumeKg: 0, minutes: 0, maxWeight: 0 }
  );

/** Moyenne de séances par semaine depuis la première séance. */
export const weeklyAverage = (history: WorkoutHistory[], now = new Date()): number => {
  if (history.length === 0) return 0;
  const oldest = Math.min(...history.map((h) => new Date(h.date).getTime()));
  const msInWeek = 7 * 24 * 60 * 60 * 1000;
  const weeks = Math.max(1, Math.ceil((now.getTime() - oldest) / msInWeek));
  return Math.round((history.length / weeks) * 10) / 10;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Plus longue série de jours consécutifs avec au moins une séance. */
export const maxDayStreak = (history: WorkoutHistory[]): number => {
  if (history.length === 0) return 0;
  const days = Array.from(new Set(history.map((h) => dayKey(new Date(h.date)))))
    .map((k) => {
      const [y, m, d] = k.split('-').map(Number);
      return new Date(y, m, d).getTime();
    })
    .sort((a, b) => a - b);

  let best = 1;
  let current = 1;
  for (let i = 1; i < days.length; i++) {
    // Arrondi : un changement d'heure (23 h ou 25 h) reste un jour d'écart.
    const diffDays = Math.round((days[i] - days[i - 1]) / 86_400_000);
    current = diffDays === 1 ? current + 1 : 1;
    best = Math.max(best, current);
  }
  return best;
};

/** Nombre de séances par jour de la semaine en cours, lundi en premier. */
export const currentWeekByDay = (history: WorkoutHistory[], now = new Date()): number[] => {
  const start = new Date(now);
  const mondayOffset = (now.getDay() + 6) % 7;
  start.setDate(now.getDate() - mondayOffset);
  start.setHours(0, 0, 0, 0);

  const counts = [0, 0, 0, 0, 0, 0, 0];
  history.forEach((h) => {
    const d = new Date(h.date);
    if (d >= start) counts[(d.getDay() + 6) % 7] += 1;
  });
  return counts;
};

/** Série en cours : jours consécutifs avec une séance, jusqu'à aujourd'hui ou hier. */
export const currentDayStreak = (history: WorkoutHistory[], now = new Date()): number => {
  const days = new Set(history.map((h) => dayKey(new Date(h.date))));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

/** Volume (kg) soulevé depuis lundi. */
export const currentWeekVolume = (history: WorkoutHistory[], now = new Date()): number => {
  const start = new Date(now);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  return history
    .filter((h) => new Date(h.date) >= start)
    .reduce((sum, h) => sum + h.exercises.reduce((s, ex) => s + exerciseVolume(ex), 0), 0);
};
