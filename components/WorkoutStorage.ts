/**
 * Accès aux séances (modèles), à leurs exercices et à l'historique des séances réalisées.
 *
 * Ce module est la SEULE frontière entre le schéma Supabase (snake_case) et le
 * modèle utilisé par les écrans (camelCase). Les écrans ne doivent jamais lire
 * directement une ligne brute de la table `exercises` : la table stocke
 * `rest_seconds` / `weight_kg` alors que l'interface manipule `restTime` / `weight`.
 */
import { supabase, Database } from './SupabaseClient';
import { TechniqueType } from './TrainingTechniques';
import type { SetSensorSummary } from './device/setAnalysis';

type WorkoutRow = Database['public']['Tables']['workouts']['Row'];
type ExerciseRow = Database['public']['Tables']['exercises']['Row'];
type ExerciseInsertRow = Database['public']['Tables']['exercises']['Insert'];

export interface TechniqueParameters {
  drops?: number;
  weightReduction?: number;
  miniSets?: number;
  pauseDuration?: number;
  workDuration?: number;
  restDuration?: number;
  targetTime?: number;
}

/** Exercice tel que manipulé par l'application. */
export interface Exercise {
  id: string;
  name: string;
  sets: number;
  /** 0 = nombre de répétitions libre (mode manuel). */
  reps: number;
  /** Charge en kg (0 = poids du corps). */
  weight: number;
  /** Repos entre les séries, en secondes. */
  restTime: number;
  notes?: string | null;
  /** Tempo cible « excentrique-pause-concentrique-pause », ex. « 3-1-1-0 ». */
  tempo?: string | null;
  imageUrl?: string;
  techniqueType?: TechniqueType;
  techniqueParams?: TechniqueParameters;
  linkedExercises?: Exercise[];
}

/** Séance (modèle) avec ses exercices, prête à l'emploi pour les écrans. */
export interface WorkoutWithExercises {
  id: string;
  user_id: string;
  name: string;
  description: string;
  category: string;
  difficulty: string;
  duration_minutes: number | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  /** Repos entre deux exercices, en secondes. */
  restTimeBetweenExercises: number;
  exercises: Exercise[];
}

/** Alias conservé pour la compatibilité des imports existants. */
export type Workout = WorkoutWithExercises;

/** Une série réellement effectuée pendant une séance. */
export interface PerformedSet {
  setNumber: number;
  reps: number;
  weight: number;
  completedAt: string;
  /** Mesures du boîtier (ou du simulateur) pour cette série, si disponibles. */
  sensor?: SetSensorSummary;
}

/** Exercice tel qu'enregistré dans `workout_history.exercises` (jsonb). */
export interface HistoryExercise {
  name: string;
  /** Nombre de séries réalisées. */
  sets: number;
  /** Répétitions moyennes par série (arrondies) — conservé pour les anciens écrans. */
  reps: number;
  /** Charge de la série la plus lourde. */
  weight: number;
  /** Détail série par série (présent pour les séances enregistrées après la refonte). */
  performed_sets?: PerformedSet[];
}

export interface WorkoutHistory {
  id: string;
  workoutId: string;
  workoutName: string;
  date: string;
  duration: number;
  totalVolume: number | null;
  exercises: HistoryExercise[];
  category: string;
  userId?: string;
}

// ---------------------------------------------------------------------------
// Mapping DB <-> application
// ---------------------------------------------------------------------------

const toNumber = (value: unknown, fallback = 0): number => {
  const n = typeof value === 'string' ? parseFloat(value) : (value as number);
  return Number.isFinite(n) ? n : fallback;
};

const TECHNIQUE_VALUES = new Set<string>(Object.values(TechniqueType));

const toTechnique = (value: unknown): TechniqueType | undefined =>
  typeof value === 'string' && TECHNIQUE_VALUES.has(value) ? (value as TechniqueType) : undefined;

/** Normalise un exercice lié (stocké en jsonb) vers le modèle applicatif. */
const toLinkedExercise = (raw: any, index: number): Exercise => ({
  id: String(raw?.id ?? `linked-${index}`),
  name: String(raw?.name ?? 'Exercice'),
  sets: Math.max(0, Math.round(toNumber(raw?.sets, 3))),
  reps: Math.max(0, Math.round(toNumber(raw?.reps, 10))),
  weight: Math.max(0, toNumber(raw?.weight ?? raw?.weight_kg, 0)),
  restTime: Math.max(0, Math.round(toNumber(raw?.restTime ?? raw?.rest_seconds, 60))),
  notes: raw?.notes ?? null,
});

export const mapExerciseRow = (row: ExerciseRow): Exercise => ({
  id: row.id,
  name: row.name,
  sets: row.sets ?? 3,
  reps: row.reps ?? 10,
  weight: Math.max(0, toNumber(row.weight_kg, 0)),
  restTime: row.rest_seconds ?? 60,
  notes: row.notes,
  tempo: row.tempo ?? null,
  techniqueType: toTechnique(row.technique_type),
  techniqueParams: (row.technique_params as TechniqueParameters | null) ?? undefined,
  linkedExercises: Array.isArray(row.linked_exercises)
    ? row.linked_exercises.map(toLinkedExercise)
    : undefined,
});

const mapWorkoutRow = (row: WorkoutRow, exercises: ExerciseRow[]): WorkoutWithExercises => ({
  id: row.id,
  user_id: row.user_id,
  name: row.name,
  description: row.description ?? '',
  category: row.category ?? 'general',
  difficulty: row.difficulty ?? 'intermediate',
  duration_minutes: row.duration_minutes,
  is_favorite: row.is_favorite ?? false,
  created_at: row.created_at,
  updated_at: row.updated_at,
  restTimeBetweenExercises: row.rest_time_between_exercises ?? 90,
  exercises: [...exercises]
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    .map(mapExerciseRow),
});

/** Code PostgREST renvoyé quand une colonne demandée n'existe pas (migration non appliquée). */
const isMissingColumnError = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === 'PGRST204' || /column .* does not exist|Could not find the '.*' column/i.test(error.message ?? ''));

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

const requireUserId = async (): Promise<string | null> => {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user.id ?? null;
};

/** Toutes les séances de l'utilisateur, avec leurs exercices, en UNE seule requête. */
export const getAllWorkouts = async (): Promise<WorkoutWithExercises[]> => {
  const userId = await requireUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('workouts')
    .select('*, exercises(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row: any) => mapWorkoutRow(row as WorkoutRow, (row.exercises ?? []) as ExerciseRow[]));
};

export const getWorkoutById = async (workoutId: string): Promise<WorkoutWithExercises | null> => {
  const { data, error } = await supabase
    .from('workouts')
    .select('*, exercises(*)')
    .eq('id', workoutId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return mapWorkoutRow(data as unknown as WorkoutRow, ((data as any).exercises ?? []) as ExerciseRow[]);
};

// ---------------------------------------------------------------------------
// Écriture des séances (modèles)
// ---------------------------------------------------------------------------

export interface NewWorkoutInput {
  name: string;
  description?: string;
  category?: string;
  difficulty?: string;
  /** Durée estimée en minutes. */
  duration?: number;
  restTimeBetweenExercises?: number;
  exercises: (Omit<Exercise, 'id'> & { id?: string })[];
}

const toExerciseInsert = (workoutId: string, ex: NewWorkoutInput['exercises'][number], index: number): ExerciseInsertRow => ({
  workout_id: workoutId,
  name: ex.name,
  sets: Math.max(0, Math.round(toNumber(ex.sets, 3))),
  reps: Math.max(0, Math.round(toNumber(ex.reps, 10))),
  rest_seconds: Math.max(0, Math.round(toNumber(ex.restTime, 60))),
  notes: ex.notes ?? null,
  order_index: index,
  weight_kg: Math.max(0, toNumber(ex.weight, 0)),
  tempo: ex.tempo?.trim() || null,
  technique_type: ex.techniqueType ?? null,
  technique_params: (ex.techniqueParams as Record<string, number> | undefined) ?? null,
  linked_exercises: ex.linkedExercises?.length
    ? ex.linkedExercises.map((l) => ({
        id: l.id,
        name: l.name,
        sets: l.sets,
        reps: l.reps,
        weight: l.weight,
        restTime: l.restTime,
      }))
    : null,
});

/** Sans la colonne `tempo` (migration 20261213180000 non appliquée). */
const withoutTempo = (row: ExerciseInsertRow): ExerciseInsertRow => {
  const { tempo, ...rest } = row;
  return rest;
};

/** Sans aucune colonne ajoutée en décembre 2026 (migration 20261213120000 non appliquée). */
const baseColumnsOnly = (row: ExerciseInsertRow): ExerciseInsertRow => {
  const { weight_kg, technique_type, technique_params, linked_exercises, tempo, ...base } = row;
  return base;
};

/**
 * Crée une séance et ses exercices.
 * En cas d'échec à l'insertion des exercices, la séance est supprimée pour ne pas
 * laisser de séance vide dans la liste de l'utilisateur.
 */
export const saveWorkout = async (input: NewWorkoutInput): Promise<WorkoutWithExercises> => {
  const userId = await requireUserId();
  if (!userId) throw new Error('Utilisateur non connecté');

  const { data: workoutRow, error: workoutError } = await supabase
    .from('workouts')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category || 'general',
      difficulty: input.difficulty || 'intermediate',
      duration_minutes: input.duration ? Math.round(input.duration) : null,
      rest_time_between_exercises: Math.round(input.restTimeBetweenExercises ?? 90),
    })
    .select()
    .single();

  if (workoutError) throw workoutError;

  const rows = input.exercises.map((ex, i) => toExerciseInsert(workoutRow.id, ex, i));

  if (rows.length > 0) {
    // Repli progressif si une migration n'est pas encore appliquée en production.
    let { error } = await supabase.from('exercises').insert(rows);
    if (isMissingColumnError(error)) {
      console.warn('[WorkoutStorage] Colonne tempo absente : appliquez la migration 20261213180000.');
      ({ error } = await supabase.from('exercises').insert(rows.map(withoutTempo)));
    }
    if (isMissingColumnError(error)) {
      console.warn('[WorkoutStorage] Colonnes étendues absentes : appliquez la migration 20261213120000. Enregistrement sans charge ni technique.');
      ({ error } = await supabase.from('exercises').insert(rows.map(baseColumnsOnly)));
    }

    if (error) {
      await supabase.from('workouts').delete().eq('id', workoutRow.id);
      throw error;
    }
  }

  const saved = await getWorkoutById(workoutRow.id);
  if (!saved) throw new Error('Séance introuvable après enregistrement');
  return saved;
};

export const deleteWorkout = async (workoutId: string): Promise<void> => {
  const { error } = await supabase.from('workouts').delete().eq('id', workoutId);
  if (error) throw error;
};

/**
 * « Archiver » supprime le modèle de séance. L'historique n'est pas affecté :
 * `workout_history` conserve une copie (jsonb) des exercices réalisés.
 */
export const archiveWorkout = async (id: string): Promise<boolean> => {
  try {
    await deleteWorkout(id);
    return true;
  } catch (error) {
    console.error('[WorkoutStorage] archiveWorkout', error);
    return false;
  }
};

// ---------------------------------------------------------------------------
// Historique des séances réalisées
// ---------------------------------------------------------------------------

const mapHistoryExercise = (raw: any): HistoryExercise => {
  const performed: PerformedSet[] | undefined = Array.isArray(raw?.performed_sets)
    ? raw.performed_sets.map((s: any, i: number) => ({
        setNumber: Math.round(toNumber(s?.setNumber, i + 1)),
        reps: Math.max(0, Math.round(toNumber(s?.reps, 0))),
        weight: Math.max(0, toNumber(s?.weight, 0)),
        completedAt: String(s?.completedAt ?? ''),
        sensor: s?.sensor ?? undefined,
      }))
    : undefined;

  return {
    name: String(raw?.name ?? 'Exercice'),
    sets: Math.max(0, Math.round(toNumber(raw?.sets, 0))),
    reps: Math.max(0, Math.round(toNumber(raw?.reps, 0))),
    weight: Math.max(0, toNumber(raw?.weight, 0)),
    performed_sets: performed,
  };
};

export const getWorkoutHistory = async (): Promise<WorkoutHistory[]> => {
  const userId = await requireUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('workout_history')
    .select('*')
    .eq('user_id', userId)
    .order('workout_date', { ascending: false });

  if (error) {
    console.error('[WorkoutStorage] getWorkoutHistory', error);
    return [];
  }

  return (data ?? []).map((item: any) => ({
    id: item.id,
    workoutId: item.id,
    workoutName: item.workout_name,
    date: item.workout_date || item.created_at,
    duration: item.duration_minutes || 0,
    totalVolume: item.total_volume != null ? toNumber(item.total_volume, 0) : null,
    exercises: Array.isArray(item.exercises) ? item.exercises.map(mapHistoryExercise) : [],
    category: 'general',
    userId,
  }));
};

/**
 * Supprime une entrée d'historique.
 * Renvoie `false` si aucune ligne n'a été supprimée (ex. : politique RLS DELETE absente),
 * pour ne plus afficher un faux succès à l'utilisateur.
 */
export const deleteHistoryEntry = async (historyId: string): Promise<boolean> => {
  const { data, error } = await supabase
    .from('workout_history')
    .delete()
    .eq('id', historyId)
    .select('id');

  if (error) {
    console.error('[WorkoutStorage] deleteHistoryEntry', error);
    return false;
  }
  return (data?.length ?? 0) > 0;
};

export interface CompletedExerciseInput {
  name: string;
  sets: PerformedSet[];
}

/**
 * Enregistre UNE entrée d'historique à partir des séries réellement effectuées.
 * (Auparavant deux fonctions écrivaient chacune une ligne, ce qui doublait
 * toutes les séances dans l'historique, les statistiques et les trophées.)
 */
export const recordWorkoutCompletion = async (
  workoutName: string,
  durationMinutes: number,
  completed: CompletedExerciseInput[]
): Promise<WorkoutHistory> => {
  const userId = await requireUserId();
  if (!userId) throw new Error('Utilisateur non connecté');

  const exercises: HistoryExercise[] = completed
    .filter((ex) => ex.sets.length > 0)
    .map((ex) => {
      const totalReps = ex.sets.reduce((sum, s) => sum + s.reps, 0);
      return {
        name: ex.name,
        sets: ex.sets.length,
        reps: Math.round(totalReps / ex.sets.length),
        weight: Math.max(...ex.sets.map((s) => s.weight)),
        performed_sets: ex.sets,
      };
    });

  const totalVolume = exercises.reduce(
    (sum, ex) => sum + (ex.performed_sets ?? []).reduce((s, set) => s + set.reps * set.weight, 0),
    0
  );

  const { data, error } = await supabase
    .from('workout_history')
    .insert({
      user_id: userId,
      workout_name: workoutName,
      workout_date: new Date().toISOString(),
      duration_minutes: durationMinutes,
      total_volume: Math.round(totalVolume * 100) / 100,
      exercises,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    workoutId: data.id,
    workoutName,
    date: data.workout_date,
    duration: durationMinutes,
    totalVolume,
    exercises,
    category: 'general',
    userId,
  };
};
