import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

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
