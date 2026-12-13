/**
 * Coaching IA.
 *
 * SÉCURITÉ : l'application n'appelle plus jamais OpenAI directement.
 * Auparavant la clé était lue depuis `EXPO_PUBLIC_OPENAI_API_KEY`, donc embarquée
 * en clair dans le bundle JavaScript (et visible par n'importe qui sur la version web).
 * Tous les appels passent désormais par les Edge Functions Supabase
 * `series-feedback` et `build-session`, qui détiennent la clé côté serveur,
 * vérifient l'abonnement et décomptent le quota.
 */
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './SupabaseClient';

export interface UserProfile {
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  fitness_level: 'beginner' | 'intermediate' | 'advanced' | 'expert' | null;
  goal: string | null;
  training_frequency: number | null;
  injuries?: string;
  available_equipment?: string[];
}

export interface WorkoutSession {
  date: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: number;
    weight: number;
  }>;
  duration_minutes: number;
  total_volume: number;
}

export interface SeriesPerformance {
  exercise_name: string;
  weight_kg: number;
  reps: number;
  set_number: number;
  // Les champs suivants ne doivent être renseignés QUE s'ils proviennent d'un capteur réel.
  rep_speed_avg?: number;
  rep_speed_last?: number;
  rom_percent?: number;
  fatigue_index?: number;
  form_score?: number;
  bounce_flag?: boolean;
  sway_flag?: boolean;
  cheat_flag?: boolean;
  velocity?: number;
  power?: number;
  quality?: number;
}

export interface SeriesFeedback {
  correction: string | null;
  adjustment: string | null;
  instruction: string;
  next_weight_kg: number | null;
  next_reps: number | null;
  rest_seconds: number;
}

export interface BuildSessionConstraints {
  available_time_min: number;
  equipment: string[];
  priority?: string[];
  avoid?: string[];
}

export interface GeneratedExercise {
  name: string;
  sets: number;
  reps: number | string;
  weight_kg: number;
  rpe: number;
  tempo: string;
  rest_seconds: number;
  notes: string;
}

export interface GeneratedSession {
  session_name: string;
  estimated_duration_min: number;
  warmup: {
    duration_min: number;
    exercises: string[];
  };
  main_exercises: GeneratedExercise[];
  progression_plan: string;
  coaching_notes: string;
}

/** Les niveaux saisis à l'inscription sont en français ; l'IA et la base attendent l'anglais. */
const LEVEL_MAP: Record<string, UserProfile['fitness_level']> = {
  debutant: 'beginner',
  beginner: 'beginner',
  intermediaire: 'intermediate',
  intermediate: 'intermediate',
  confirme: 'advanced',
  advanced: 'advanced',
  expert: 'expert',
};

const GOAL_LABELS: Record<string, string> = {
  force: 'Force',
  masse: 'Prise de masse',
  tonicite: 'Tonicité',
  endurance: 'Endurance',
  explosivite: 'Explosivité',
  perte: 'Perte de poids',
};

const NEUTRAL_FEEDBACK: SeriesFeedback = {
  correction: null,
  adjustment: null,
  instruction: '',
  next_weight_kg: null,
  next_reps: null,
  rest_seconds: 90,
};

/** Extrait le corps JSON d'une réponse d'erreur d'Edge Function (403 quota, 429 limite…). */
const readFunctionError = async (error: unknown): Promise<Record<string, any> | null> => {
  if (error instanceof FunctionsHttpError) {
    try {
      return await (error.context as Response).json();
    } catch {
      return null;
    }
  }
  return null;
};

class OpenAICoachingService {
  /**
   * Profil réellement saisi par l'utilisateur (table `profiles`), complété par
   * `user_profiles_extended` si elle contient des informations.
   * Aucune valeur par défaut fictive n'est plus inventée (avant : 30 ans, 75 kg…).
   */
  async getUserProfile(): Promise<UserProfile | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user.id;
      if (!userId) return null;

      const [{ data: base }, { data: extended }] = await Promise.all([
        supabase.from('profiles').select('age, weight, height, fitness_level, goals').eq('id', userId).maybeSingle(),
        supabase.from('user_profiles_extended').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      const rawGoal = extended?.goal ?? base?.goals?.[0] ?? null;

      return {
        age: extended?.age ?? base?.age ?? null,
        height_cm: extended?.height_cm ?? (base?.height != null ? Number(base.height) : null),
        weight_kg: extended?.body_weight_kg ?? extended?.weight_kg ?? (base?.weight != null ? Number(base.weight) : null),
        fitness_level: LEVEL_MAP[(extended?.fitness_level ?? base?.fitness_level ?? '') as string] ?? null,
        goal: rawGoal ? GOAL_LABELS[rawGoal] ?? rawGoal : null,
        training_frequency: extended?.training_frequency ?? null,
        injuries: extended?.injuries ?? undefined,
        available_equipment: extended?.available_equipment ?? undefined,
      };
    } catch (error) {
      console.error('[Coaching] getUserProfile', error);
      return null;
    }
  }

  async getWorkoutHistory(limit: number = 8): Promise<WorkoutSession[]> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user.id;
      if (!userId) return [];

      const { data, error } = await supabase
        .from('workout_history')
        .select('workout_date, exercises, duration_minutes, total_volume')
        .eq('user_id', userId)
        .order('workout_date', { ascending: false })
        .limit(limit);

      if (error || !data) return [];

      return data.map(row => ({
        date: new Date(row.workout_date).toISOString().split('T')[0],
        exercises: (Array.isArray(row.exercises) ? row.exercises : []) as WorkoutSession['exercises'],
        duration_minutes: row.duration_minutes || 0,
        total_volume: Number(row.total_volume) || 0,
      }));
    } catch (error) {
      console.error('[Coaching] getWorkoutHistory', error);
      return [];
    }
  }

  /**
   * Retour IA après une série. Ne lève jamais d'exception : en cas d'indisponibilité,
   * renvoie un retour neutre (instruction vide) pour ne pas gêner la séance.
   */
  async getSeriesFeedback(performance: SeriesPerformance): Promise<SeriesFeedback> {
    try {
      const [user, history] = await Promise.all([this.getUserProfile(), this.getWorkoutHistory(3)]);
      if (!user) return NEUTRAL_FEEDBACK;

      const { data, error } = await supabase.functions.invoke<SeriesFeedback>('series-feedback', {
        body: {
          type: 'SERIES_FEEDBACK',
          user,
          history: { last_sessions: history },
          live: performance,
        },
      });

      if (error) {
        const body = await readFunctionError(error);
        // 403 (fonction non incluse) / 429 (quota atteint) : on relaie le message du serveur.
        if (body?.instruction) return { ...NEUTRAL_FEEDBACK, instruction: String(body.instruction) };
        console.warn('[Coaching] series-feedback indisponible', error.message);
        return NEUTRAL_FEEDBACK;
      }

      return { ...NEUTRAL_FEEDBACK, ...(data ?? {}) };
    } catch (error) {
      console.error('[Coaching] getSeriesFeedback', error);
      return NEUTRAL_FEEDBACK;
    }
  }

  async buildSession(constraints: BuildSessionConstraints): Promise<GeneratedSession | null> {
    const [user, history] = await Promise.all([this.getUserProfile(), this.getWorkoutHistory(8)]);
    if (!user) throw new Error('Profil utilisateur introuvable');

    const { data, error } = await supabase.functions.invoke<GeneratedSession>('build-session', {
      body: {
        type: 'BUILD_SESSION',
        user,
        history: { last_sessions: history },
        constraints,
      },
    });

    if (error) {
      const body = await readFunctionError(error);
      throw new Error(body?.message || body?.error || error.message || 'Génération de séance indisponible');
    }

    return data ?? null;
  }

  async saveUserProfile(profile: Partial<UserProfile>): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user.id;
      if (!userId) return false;

      // `onConflict: 'user_id'` est indispensable : sans lui, l'upsert portait sur la clé
      // primaire `id` et échouait silencieusement sur la contrainte UNIQUE(user_id).
      const { error } = await supabase
        .from('user_profiles_extended')
        .upsert(
          { user_id: userId, ...profile, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' }
        );

      return !error;
    } catch (error) {
      console.error('[Coaching] saveUserProfile', error);
      return false;
    }
  }
}

export const openAICoachingService = new OpenAICoachingService();
