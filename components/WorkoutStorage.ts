import { supabase, Database } from './SupabaseClient';
import { TechniqueType } from './TrainingTechniques';

export type Workout = Database['public']['Tables']['workouts']['Row'];
export type WorkoutInsert = Database['public']['Tables']['workouts']['Insert'];
export type WorkoutUpdate = Database['public']['Tables']['workouts']['Update'];

export type Exercise = Database['public']['Tables']['exercises']['Row'];
export type ExerciseInsert = Database['public']['Tables']['exercises']['Insert'];
export type ExerciseUpdate = Database['public']['Tables']['exercises']['Update'];

export type WorkoutSession = Database['public']['Tables']['workout_sessions']['Row'];
export type WorkoutSessionInsert = Database['public']['Tables']['workout_sessions']['Insert'];
export type WorkoutSessionUpdate = Database['public']['Tables']['workout_sessions']['Update'];

export type ExerciseLog = Database['public']['Tables']['exercise_logs']['Row'];
export type ExerciseLogInsert = Database['public']['Tables']['exercise_logs']['Insert'];

export interface TechniqueParameters {
  drops?: number;
  weightReduction?: number;
  miniSets?: number;
  pauseDuration?: number;
  workDuration?: number;
  restDuration?: number;
  targetTime?: number;
}

export interface WorkoutHistory {
  id: string;
  workoutId: string;
  workoutName: string;
  date: string;
  duration: number;
  exercises: any[];
  category: string;
  userId?: string;
}

export interface WorkoutWithExercises extends Workout {
  exercises: Exercise[];
}

export const createWorkout = async (userId: string, workoutData: Omit<WorkoutInsert, 'user_id'>): Promise<Workout> => {
  const { data, error } = await supabase
    .from('workouts')
    .insert({ ...workoutData, user_id: userId })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getWorkouts = async (userId?: string): Promise<Workout[]> => {
  let finalUserId = userId;

  if (!finalUserId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    finalUserId = user.id;
  }

  const { data, error } = await supabase
    .from('workouts')
    .select('*')
    .eq('user_id', finalUserId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const getAllWorkouts = async (): Promise<WorkoutWithExercises[]> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const workouts = await getWorkouts(user.id);

  const workoutsWithExercises = await Promise.all(
    workouts.map(async (workout) => {
      const { data: exercises, error } = await supabase
        .from('exercises')
        .select('*')
        .eq('workout_id', workout.id)
        .order('order_index', { ascending: true });

      if (error) {
        console.error('Error loading exercises for workout:', workout.id, error);
        return { ...workout, exercises: [] };
      }

      return { ...workout, exercises: exercises || [] };
    })
  );

  return workoutsWithExercises;
};

export const getWorkout = async (workoutId: string): Promise<WorkoutWithExercises | null> => {
  const { data: workout, error: workoutError } = await supabase
    .from('workouts')
    .select('*')
    .eq('id', workoutId)
    .maybeSingle();

  if (workoutError) throw workoutError;
  if (!workout) return null;

  const { data: exercises, error: exercisesError } = await supabase
    .from('exercises')
    .select('*')
    .eq('workout_id', workoutId)
    .order('order_index', { ascending: true });

  if (exercisesError) throw exercisesError;

  return {
    ...workout,
    exercises: exercises || [],
  };
};

export const updateWorkout = async (workoutId: string, updates: WorkoutUpdate): Promise<Workout> => {
  const { data, error } = await supabase
    .from('workouts')
    .update(updates)
    .eq('id', workoutId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteWorkout = async (workoutId: string): Promise<void> => {
  const { error } = await supabase
    .from('workouts')
    .delete()
    .eq('id', workoutId);

  if (error) throw error;
};

export const toggleFavoriteWorkout = async (workoutId: string, isFavorite: boolean): Promise<void> => {
  await updateWorkout(workoutId, { is_favorite: isFavorite });
};

export const addExerciseToWorkout = async (workoutId: string, exerciseData: Omit<ExerciseInsert, 'workout_id'>): Promise<Exercise> => {
  const { data, error } = await supabase
    .from('exercises')
    .insert({ ...exerciseData, workout_id: workoutId })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateExercise = async (exerciseId: string, updates: ExerciseUpdate): Promise<Exercise> => {
  const { data, error } = await supabase
    .from('exercises')
    .update(updates)
    .eq('id', exerciseId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteExercise = async (exerciseId: string): Promise<void> => {
  const { error } = await supabase
    .from('exercises')
    .delete()
    .eq('id', exerciseId);

  if (error) throw error;
};

export const startWorkoutSession = async (userId: string, workoutId: string): Promise<WorkoutSession> => {
  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      user_id: userId,
      workout_id: workoutId,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const completeWorkoutSession = async (
  sessionId: string,
  durationMinutes: number,
  caloriesBurned?: number,
  notes?: string
): Promise<WorkoutSession> => {
  const { data, error } = await supabase
    .from('workout_sessions')
    .update({
      completed_at: new Date().toISOString(),
      duration_minutes: durationMinutes,
      calories_burned: caloriesBurned,
      notes: notes,
    })
    .eq('id', sessionId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getWorkoutSessions = async (userId: string): Promise<WorkoutSession[]> => {
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const getRecentWorkouts = async (userId: string, limit: number = 10): Promise<WorkoutSession[]> => {
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
};

export const logExercise = async (logData: ExerciseLogInsert): Promise<ExerciseLog> => {
  const { data, error } = await supabase
    .from('exercise_logs')
    .insert(logData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getWorkoutStats = async (userId: string) => {
  const sessions = await getWorkoutSessions(userId);
  const completedSessions = sessions.filter(s => s.completed_at);

  const totalWorkouts = completedSessions.length;
  const totalMinutes = completedSessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
  const totalCalories = completedSessions.reduce((sum, s) => sum + (s.calories_burned || 0), 0);

  const thisWeek = completedSessions.filter(s => {
    const sessionDate = new Date(s.completed_at!);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return sessionDate >= weekAgo;
  }).length;

  return {
    totalWorkouts,
    totalMinutes,
    totalCalories,
    workoutsThisWeek: thisWeek,
  };
};

export const saveWorkout = async (workout: any): Promise<any> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');

  return createWorkout(user.id, workout);
};

export const getWorkoutById = async (id: string): Promise<any> => {
  return getWorkout(id);
};

export const archiveWorkout = async (id: string): Promise<boolean> => {
  try {
    await deleteWorkout(id);
    return true;
  } catch {
    return false;
  }
};

export const getWorkoutHistory = async (): Promise<WorkoutHistory[]> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('workout_history')
    .select('*')
    .eq('user_id', user.id)
    .order('workout_date', { ascending: false });

  if (error) {
    console.error('Error fetching workout history:', error);
    return [];
  }

  return (data || []).map(item => ({
    id: item.id,
    workoutId: item.id,
    workoutName: item.workout_name,
    date: item.workout_date || new Date().toISOString(),
    duration: item.duration_minutes || 0,
    exercises: item.exercises || [],
    category: 'general',
    userId: user.id
  }));
};

export const deleteHistoryEntry = async (historyId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('workout_history')
      .delete()
      .eq('id', historyId);

    if (error) throw error;
    return true;
  } catch {
    return false;
  }
};

export const recordWorkoutCompletion = async (workout: any, actualDuration: number): Promise<WorkoutHistory> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('workout_history')
    .insert([{
      user_id: user.id,
      workout_name: workout.name,
      workout_date: new Date().toISOString(),
      duration_minutes: actualDuration,
      exercises: workout.exercises,
    }])
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    workoutId: workout.id,
    workoutName: workout.name,
    date: data.workout_date || new Date().toISOString(),
    duration: actualDuration,
    exercises: workout.exercises,
    category: workout.category || 'general',
    userId: user.id
  };
};
