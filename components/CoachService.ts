/**
 * Coach IA (Claude, d'Anthropic).
 *
 * L'application n'appelle jamais l'IA directement : tout passe par les Edge Functions
 * Supabase, qui détiennent la clé, vérifient la formule de l'utilisateur et son quota.
 *   - series-feedback : conseil après chaque série (formule Premium)
 *   - session-recap   : récap de fin de séance (formules Coach et Premium)
 *   - build-session   : conversation avec le coach et création de programmes (Coach et Premium)
 */
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './SupabaseClient';
import type { CoachProgram } from './programPlan';
import type { decisionPayload } from './device/setDecision';
import type { SessionRecap } from './WorkoutStorage';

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

export interface SeriesPerformance {
  exercise_name: string;
  weight_kg: number;
  reps: number;
  set_number: number;
  target_reps?: number | null;
  tempo?: string | null;
  /** « ble » = vrai boîtier, « simulator » = test. */
  source?: 'ble' | 'simulator';
  rep_velocities?: number[];
  best_velocity?: number;
  partial_reps?: number;
  tempo_score?: number | null;
  // Les champs suivants ne doivent être renseignés QUE s'ils proviennent d'un capteur réel.
  rep_speed_avg?: number;
  rep_speed_last?: number;
  rom_percent?: number;
  fatigue_index?: number;
  bounce_flag?: boolean;
  sway_flag?: boolean;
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

/** Contexte de la séance envoyé avec une série, pour que le conseil porte sur la suite. */
export interface SeriesContext {
  next: {
    sets_remaining: number;
    planned_weight_kg: number | null;
    planned_reps: number | null;
    planned_rest_seconds: number | null;
    next_exercise?: string | null;
  };
  previous_sets: {
    reps: number;
    weight: number;
    velocity?: number | null;
    velocity_loss?: number | null;
    partial_reps?: number | null;
  }[];
  /** Décision du moteur MyRep, que Claude explique ou nuance. */
  engine?: ReturnType<typeof decisionPayload>;
}

/** Séance de test (simulateur) : envoyée telle quelle pour le récap, jamais enregistrée. */
export interface TestSessionPayload {
  workout_name: string;
  duration_minutes: number;
  total_volume: number;
  exercises: unknown[];
}

export interface CoachMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CoachReply {
  reply: string;
  program: CoachProgram | null;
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

class CoachService {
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
      console.error('[Coach] getUserProfile', error);
      return null;
    }
  }

  /**
   * Conseil après une série (formule Premium). Ne lève jamais d'exception : en cas
   * d'indisponibilité, renvoie un retour neutre (instruction vide) pour ne pas gêner la séance.
   */
  async getSeriesFeedback(performance: SeriesPerformance, context?: SeriesContext): Promise<SeriesFeedback> {
    try {
      const { data, error } = await supabase.functions.invoke<SeriesFeedback>('series-feedback', {
        body: { live: performance, ...(context ?? {}) },
      });
      if (error) {
        console.warn('[Coach] series-feedback indisponible', (await readFunctionError(error))?.message ?? error.message);
        return NEUTRAL_FEEDBACK;
      }
      return { ...NEUTRAL_FEEDBACK, ...(data ?? {}) };
    } catch (error) {
      console.error('[Coach] getSeriesFeedback', error);
      return NEUTRAL_FEEDBACK;
    }
  }

  /** Récap de fin de séance (formules Coach et Premium). Lève une erreur au message lisible. */
  async getSessionRecap(session: string | TestSessionPayload): Promise<SessionRecap> {
    const { data, error } = await supabase.functions.invoke<SessionRecap>('session-recap', {
      body: typeof session === 'string' ? { history_id: session } : { test_session: session },
    });
    if (error) {
      const body = await readFunctionError(error);
      throw new Error(body?.message || 'Récap indisponible pour le moment.');
    }
    if (!data) throw new Error('Récap indisponible pour le moment.');
    return data;
  }

  /** Conversation avec le coach IA ; renvoie sa réponse et, s'il en a créé un, le programme. */
  async chat(messages: CoachMessage[]): Promise<CoachReply> {
    const { data, error } = await supabase.functions.invoke<CoachReply>('build-session', {
      body: { messages: messages.slice(-12) },
    });
    if (error) {
      const body = await readFunctionError(error);
      throw new Error(body?.message || 'Le coach IA est indisponible pour le moment.');
    }
    return { reply: data?.reply ?? '', program: data?.program ?? null };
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
      console.error('[Coach] saveUserProfile', error);
      return false;
    }
  }
}

export const coachService = new CoachService();
