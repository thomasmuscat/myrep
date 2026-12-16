/**
 * Trophées MyRep.
 *
 * Les trophées sont CALCULÉS à partir de l'historique des séances (table workout_history)
 * à chaque affichage. Rien n'est stocké sur le téléphone : ils sont identiques sur tous les
 * appareils de l'utilisateur, ne peuvent pas être perdus, et ne peuvent pas être faussés.
 * (Auparavant ils étaient gardés dans le stockage local, ce qui provoquait de faux
 * trophées « débloqués » et des écarts entre téléphones.)
 */
import { getWorkoutHistory, WorkoutHistory } from './WorkoutStorage';
import { exerciseMaxWeight, exerciseReps, maxDayStreak } from './WorkoutMetrics';
import { TrophyCategory, TrophyTier } from './TrophyIcons';
import { measuredExercises, strengthTrend, velocityPoints } from './velocityProfile';

export type TrophyMetric =
  | 'workouts' | 'reps' | 'weight' | 'minutes' | 'days'
  // Mesures du boîtier (séries enregistrées avec le vrai boîtier, jamais le simulateur)
  | 'perfect_sessions' | 'steady_sets' | 'best_velocity_cms' | 'strength_gain';

export interface TrophyCondition {
  type: 'count' | 'value' | 'streak' | 'time';
  target: number;
  metric: TrophyMetric | string;
}

export interface TrophyDefinition {
  id: string;
  name: string;
  description: string;
  category: TrophyCategory;
  tier: TrophyTier;
  condition: TrophyCondition;
}

export interface Trophy extends TrophyDefinition {
  isUnlocked: boolean;
  /** Progression 0–100. */
  progress: number;
  /** Date de la séance qui a permis de débloquer le trophée. */
  unlockedAt?: string;
}

export interface RecentTrophy extends Trophy {
  unlockedAt: string;
}

export const trophiesData: TrophyDefinition[] = [
  // Trophées de progression
  {
    id: 'progression_1',
    name: 'Premier pas',
    description: 'Effectuer sa première séance d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.BRONZE,
    condition: { type: 'count', target: 1, metric: 'workouts' }
  },
  {
    id: 'progression_2',
    name: 'Régulier',
    description: 'Effectuer 10 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.SILVER,
    condition: { type: 'count', target: 10, metric: 'workouts' }
  },
  {
    id: 'progression_3',
    name: 'Dévoué',
    description: 'Effectuer 50 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.GOLD,
    condition: { type: 'count', target: 50, metric: 'workouts' }
  },
  {
    id: 'progression_4',
    name: 'Athlète accompli',
    description: 'Effectuer 100 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'count', target: 100, metric: 'workouts' }
  },
  
  // Trophées de répétitions
  {
    id: 'reps_1',
    name: '1K Répétitions',
    description: 'Effectuer 1 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.BRONZE,
    condition: { type: 'count', target: 1000, metric: 'reps' }
  },
  {
    id: 'reps_2',
    name: '5K Répétitions',
    description: 'Effectuer 5 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.SILVER,
    condition: { type: 'count', target: 5000, metric: 'reps' }
  },
  {
    id: 'reps_3',
    name: '10K Répétitions',
    description: 'Effectuer 10 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.GOLD,
    condition: { type: 'count', target: 10000, metric: 'reps' }
  },
  {
    id: 'reps_4',
    name: '50K Répétitions',
    description: 'Effectuer 50 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'count', target: 50000, metric: 'reps' }
  },
  
  // Trophées de performance
  {
    id: 'performance_1',
    name: 'Défi 50 kg',
    description: 'Soulever 50 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.BRONZE,
    condition: { type: 'value', target: 50, metric: 'weight' }
  },
  {
    id: 'performance_2',
    name: 'Défi 100 kg',
    description: 'Soulever 100 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.SILVER,
    condition: { type: 'value', target: 100, metric: 'weight' }
  },
  {
    id: 'performance_3',
    name: 'Défi 150 kg',
    description: 'Soulever 150 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.GOLD,
    condition: { type: 'value', target: 150, metric: 'weight' }
  },
  {
    id: 'performance_4',
    name: 'Défi 200 kg',
    description: 'Soulever 200 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'value', target: 200, metric: 'weight' }
  },
  
  // Trophées de consistance
  {
    id: 'consistance_1',
    name: 'Régulier',
    description: 'S\'entraîner 3 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.BRONZE,
    condition: { type: 'streak', target: 3, metric: 'days' }
  },
  {
    id: 'consistance_2',
    name: 'Déterminé',
    description: 'S\'entraîner 7 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.SILVER,
    condition: { type: 'streak', target: 7, metric: 'days' }
  },
  {
    id: 'consistance_3',
    name: 'Infatigable',
    description: 'S\'entraîner 14 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.GOLD,
    condition: { type: 'streak', target: 14, metric: 'days' }
  },
  {
    id: 'consistance_4',
    name: 'Machine',
    description: 'S\'entraîner 30 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'streak', target: 30, metric: 'days' }
  },
  
  // Trophées de temps
  {
    id: 'temps_1',
    name: 'Échauffement',
    description: 'Passer 60 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.BRONZE,
    condition: { type: 'time', target: 60, metric: 'minutes' }
  },
  {
    id: 'temps_2',
    name: 'Endurant',
    description: 'Passer 300 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.SILVER,
    condition: { type: 'time', target: 300, metric: 'minutes' }
  },
  {
    id: 'temps_3',
    name: 'Marathonien',
    description: 'Passer 1 000 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.GOLD,
    condition: { type: 'time', target: 1000, metric: 'minutes' }
  },
  {
    id: 'temps_4',
    name: 'Légende',
    description: 'Passer 5 000 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'time', target: 5000, metric: 'minutes' }
  },

  // Trophées du boîtier MyRep : ce que seule la mesure de la vitesse permet de savoir
  {
    id: 'boitier_1',
    name: 'Série parfaite',
    description: 'Une séance d\'au moins 3 séries mesurées, sans aucune demi-rep',
    category: TrophyCategory.BOITIER,
    tier: TrophyTier.BRONZE,
    condition: { type: 'count', target: 1, metric: 'perfect_sessions' }
  },
  {
    id: 'boitier_2',
    name: 'Métronome',
    description: '5 séries d\'une même séance avec moins de 10 % de perte de vitesse',
    category: TrophyCategory.BOITIER,
    tier: TrophyTier.SILVER,
    condition: { type: 'count', target: 5, metric: 'steady_sets' }
  },
  {
    id: 'boitier_3',
    name: 'Éclair',
    description: 'Une rep à plus de 1 m/s avec au moins 20 kg',
    category: TrophyCategory.BOITIER,
    tier: TrophyTier.GOLD,
    condition: { type: 'value', target: 100, metric: 'best_velocity_cms' }
  },
  {
    id: 'boitier_4',
    name: 'Force prouvée',
    description: '+10 % de vitesse à charge égale en 8 semaines sur un exercice',
    category: TrophyCategory.BOITIER,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'value', target: 10, metric: 'strength_gain' }
  }
];

/** Statistiques du boîtier pour une séance (séries du vrai boîtier uniquement). */
function sensorStats(entry: WorkoutHistory) {
  const sets = entry.exercises.flatMap((ex) => ex.performed_sets ?? []).filter((s) => s.sensor && s.sensor.source !== 'simulator');
  return {
    perfect: sets.length >= 3 && sets.every((s) => (s.sensor?.partialReps ?? 0) === 0),
    steady: sets.filter((s) => (s.sensor?.velocityLossPercent ?? 100) < 10).length,
    bestCms: Math.round(Math.max(0, ...sets.filter((s) => s.weight >= 20).map((s) => s.sensor?.bestVelocity ?? 0)) * 100),
  };
}

/** Meilleure progression de vitesse à charge égale (%), tous exercices confondus. */
function bestStrengthGain(history: WorkoutHistory[], now: Date): number {
  const points = velocityPoints(history);
  return Math.max(0, ...measuredExercises(points).map((name) => strengthTrend(points, name, now)?.gainPercent ?? 0));
}

// Initialiser les trophées pour un nouvel utilisateur
/**
 * Parcourt l'historique dans l'ordre chronologique et cumule les statistiques séance
 * après séance : on retrouve ainsi la date exacte à laquelle chaque seuil a été franchi.
 */
export function computeTrophies(history: WorkoutHistory[]): Trophy[] {
  const chronological = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const unlockedAt = new Map<string, string>();
  const totals: Record<TrophyMetric, number> = {
    workouts: 0, reps: 0, weight: 0, minutes: 0, days: 0,
    perfect_sessions: 0, steady_sets: 0, best_velocity_cms: 0, strength_gain: 0,
  };

  chronological.forEach((entry, index) => {
    totals.workouts += 1;
    totals.minutes += entry.duration;
    entry.exercises.forEach((ex) => {
      totals.reps += exerciseReps(ex);
      totals.weight = Math.max(totals.weight, exerciseMaxWeight(ex));
    });
    totals.days = maxDayStreak(chronological.slice(0, index + 1));
    const sensor = sensorStats(entry);
    if (sensor.perfect) totals.perfect_sessions += 1;
    totals.steady_sets = Math.max(totals.steady_sets, sensor.steady);
    totals.best_velocity_cms = Math.max(totals.best_velocity_cms, sensor.bestCms);
    if (sensor.steady > 0 || sensor.bestCms > 0) {
      totals.strength_gain = Math.max(totals.strength_gain, bestStrengthGain(chronological.slice(0, index + 1), new Date(entry.date)));
    }

    trophiesData.forEach((t) => {
      const value = totals[t.condition.metric as TrophyMetric] ?? 0;
      if (!unlockedAt.has(t.id) && value >= t.condition.target) unlockedAt.set(t.id, entry.date);
    });
  });

  return trophiesData.map((t) => {
    const value = totals[t.condition.metric as TrophyMetric] ?? 0;
    const date = unlockedAt.get(t.id);
    return {
      ...t,
      isUnlocked: !!date,
      progress: Math.min(100, Math.round((value / t.condition.target) * 100)),
      unlockedAt: date,
    };
  });
}

/** Tous les trophées de l'utilisateur connecté, avec leur progression. */
export const getUserTrophies = async (): Promise<Trophy[]> => computeTrophies(await getWorkoutHistory());

export const getUnlockedTrophies = async (): Promise<Trophy[]> =>
  (await getUserTrophies()).filter((t) => t.isUnlocked);

/** Derniers trophées débloqués, du plus récent au plus ancien. */
export const getRecentTrophies = async (limit: number = 5): Promise<RecentTrophy[]> =>
  (await getUnlockedTrophies())
    .filter((t): t is RecentTrophy => !!t.unlockedAt)
    .sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime())
    .slice(0, limit);
