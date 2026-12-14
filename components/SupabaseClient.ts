import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../constants/supabase';

// Par défaut : le projet MyRep (constants/supabase.ts). Un fichier .env peut le remplacer.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL;
const supabaseKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  SUPABASE_PUBLISHABLE_KEY;

// Sur iOS/Android il n'existe pas de localStorage : sans `storage` explicite,
// supabase-js ne persiste pas la session et l'utilisateur est déconnecté à
// chaque relance de l'application. Sur le web, le localStorage par défaut suffit.
const isWeb = Platform.OS === 'web';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: isWeb ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Le rafraîchissement automatique du jeton doit être suspendu en arrière-plan
// et relancé au retour au premier plan (recommandation officielle Supabase pour React Native).
if (!isWeb) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          age: number | null;
          weight: number | null;
          height: number | null;
          fitness_level: string;
          goals: string[];
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          age?: number | null;
          weight?: number | null;
          height?: number | null;
          fitness_level?: string;
          goals?: string[];
          avatar_url?: string | null;
        };
        Update: {
          email?: string;
          full_name?: string | null;
          age?: number | null;
          weight?: number | null;
          height?: number | null;
          fitness_level?: string;
          goals?: string[];
          avatar_url?: string | null;
        };
      };
      workouts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          category: string;
          difficulty: string;
          duration_minutes: number | null;
          is_favorite: boolean;
          rest_time_between_exercises: number | null;
          created_at: string;
          updated_at: string;
          program_id?: string | null;
          program_week?: number | null;
          program_day?: number | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          category?: string;
          difficulty?: string;
          duration_minutes?: number | null;
          is_favorite?: boolean;
          rest_time_between_exercises?: number | null;
          program_id?: string | null;
          program_week?: number | null;
          program_day?: number | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          category?: string;
          difficulty?: string;
          duration_minutes?: number | null;
          is_favorite?: boolean;
          rest_time_between_exercises?: number | null;
        };
      };
      exercises: {
        Row: {
          id: string;
          workout_id: string;
          name: string;
          sets: number;
          reps: number;
          rest_seconds: number;
          notes: string | null;
          order_index: number;
          created_at: string;
          // Colonnes ajoutées par la migration 20261213120000 (nullable / optionnelles)
          weight_kg?: number | null;
          technique_type?: string | null;
          technique_params?: Record<string, number> | null;
          linked_exercises?: unknown[] | null;
          tempo?: string | null;
        };
        Insert: {
          id?: string;
          workout_id: string;
          name: string;
          sets?: number;
          reps?: number;
          rest_seconds?: number;
          notes?: string | null;
          order_index?: number;
          weight_kg?: number | null;
          technique_type?: string | null;
          technique_params?: Record<string, number> | null;
          linked_exercises?: unknown[] | null;
          tempo?: string | null;
        };
        Update: {
          name?: string;
          sets?: number;
          reps?: number;
          rest_seconds?: number;
          notes?: string | null;
          order_index?: number;
        };
      };
      workout_sessions: {
        Row: {
          id: string;
          user_id: string;
          workout_id: string;
          started_at: string;
          completed_at: string | null;
          duration_minutes: number | null;
          notes: string | null;
          calories_burned: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          workout_id: string;
          started_at?: string;
          completed_at?: string | null;
          duration_minutes?: number | null;
          notes?: string | null;
          calories_burned?: number | null;
        };
        Update: {
          completed_at?: string | null;
          duration_minutes?: number | null;
          notes?: string | null;
          calories_burned?: number | null;
        };
      };
      exercise_logs: {
        Row: {
          id: string;
          session_id: string;
          exercise_id: string;
          sets_completed: number;
          reps_completed: number[];
          weight_used: number[];
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          exercise_id: string;
          sets_completed?: number;
          reps_completed?: number[];
          weight_used?: number[];
          notes?: string | null;
        };
        Update: {
          sets_completed?: number;
          reps_completed?: number[];
          weight_used?: number[];
          notes?: string | null;
        };
      };
    };
  };
};
