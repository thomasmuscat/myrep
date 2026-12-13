/**
 * MyRep Power Index (MPI) Calculation Service
 *
 * This service provides real-time calculation and management of the MyRep Power Index,
 * a revolutionary biomechanical performance metric that combines load, velocity,
 * amplitude quality, and movement regularity to create a universal, comparable
 * training performance score.
 *
 * Key Features:
 * - Basic MPI: (Load × Velocity) / Body Weight
 * - Advanced MPI: (Load × Velocity × Amplitude × Regularity) / Body Weight
 * - Real-time calculation during workouts
 * - Automatic percentile ranking
 * - Athlete profile detection
 * - Performance trend analysis
 */

import { supabase } from './SupabaseClient';
import {
  calculateBasicMPI,
  calculateAdvancedMPI,
  calculateMPIScores,
  calculateAmplitudeFactor,
  calculateRegularityFactor,
  type MPIComponents,
  type MPIScore,
} from './mpiFormulas';

export {
  calculateBasicMPI,
  calculateAdvancedMPI,
  calculateMPIScores,
  calculateAmplitudeFactor,
  calculateRegularityFactor,
};
export type { MPIComponents, MPIScore };

// ============================================================================
// TYPES
// ============================================================================

export interface MPISessionSummary {
  id: string;
  userId: string;
  workoutHistoryId: string;
  sessionDate: string;
  totalSets: number;
  avgMpiBasic: number;
  maxMpiBasic: number;
  avgMpiAdvanced: number;
  maxMpiAdvanced: number;
  explosivityIndex: number;
  enduranceIndex: number;
  qualityIndex: number;
}

export interface MPIUserProfile {
  id: string;
  userId: string;
  currentMpiRating: number;
  peakMpiBasic: number;
  peakMpiAdvanced: number;
  peakMpiDate: string | null;
  avgMpi7days: number;
  avgMpi30days: number;
  totalMpiSessions: number;
  athleteProfile: 'explosive' | 'strength' | 'endurance' | 'balanced' | 'undefined';
  lastCalculated: string;
}

export interface MPIRanking {
  userId: string;
  rankPosition: number;
  mpiScore: number;
  categoryValue?: string;
}

export interface MPIExerciseBenchmark {
  exerciseName: string;
  currentMpi: number;
  bestMpi: number;
  bestMpiDate: string | null;
  sessionsCount: number;
  trend7days: 'improving' | 'stable' | 'declining' | null;
  trend30days: 'improving' | 'stable' | 'declining' | null;
  stagnationAlert: boolean;
  deloadRecommended: boolean;
}

// ============================================================================
// DATABASE OPERATIONS
// ============================================================================

/**
 * Save MPI score to database
 */
export async function saveMPIScore(
  userId: string,
  workoutHistoryId: string,
  seriesPerformanceId: string,
  exerciseName: string,
  setNumber: number,
  components: MPIComponents,
  mpiScores: MPIScore
): Promise<{ success: boolean; error?: any }> {
  try {
    const { error } = await supabase
      .from('mpi_scores')
      .insert({
        user_id: userId,
        workout_history_id: workoutHistoryId,
        series_performance_id: seriesPerformanceId,
        exercise_name: exerciseName,
        set_number: setNumber,
        load_kg: components.loadKg,
        avg_concentric_velocity: components.avgConcentricVelocity,
        body_weight_kg: components.bodyWeightKg,
        amplitude_factor: components.amplitudeFactor || 1.0,
        regularity_factor: components.regularityFactor || 1.0,
        mpi_basic: mpiScores.basic,
        mpi_advanced: mpiScores.advanced,
        timestamp: new Date().toISOString()
      });

    if (error) throw error;

    return { success: true };
  } catch (error) {
    console.error('Error saving MPI score:', error);
    return { success: false, error };
  }
}

/**
 * Get user's MPI profile
 */
export async function getUserMPIProfile(userId: string): Promise<MPIUserProfile | null> {
  try {
    const { data, error } = await supabase
      .from('mpi_user_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    if (!data) return null;

    return {
      id: data.id,
      userId: data.user_id,
      currentMpiRating: data.current_mpi_rating || 0,
      peakMpiBasic: data.peak_mpi_basic || 0,
      peakMpiAdvanced: data.peak_mpi_advanced || 0,
      peakMpiDate: data.peak_mpi_date,
      avgMpi7days: data.avg_mpi_7days || 0,
      avgMpi30days: data.avg_mpi_30days || 0,
      totalMpiSessions: data.total_mpi_sessions || 0,
      athleteProfile: data.athlete_profile || 'undefined',
      lastCalculated: data.last_calculated
    };
  } catch (error) {
    console.error('Error fetching MPI profile:', error);
    return null;
  }
}

/**
 * Get MPI history for charts
 */
export async function getMPIHistory(
  userId: string,
  daysBack: number = 30
): Promise<{ date: string; mpiBasic: number; mpiAdvanced: number }[]> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const { data, error } = await supabase
      .from('mpi_session_summaries')
      .select('session_date, avg_mpi_basic, avg_mpi_advanced')
      .eq('user_id', userId)
      .gte('session_date', startDate.toISOString())
      .order('session_date', { ascending: true });

    if (error) throw error;

    return (data || []).map(item => ({
      date: item.session_date,
      mpiBasic: item.avg_mpi_basic || 0,
      mpiAdvanced: item.avg_mpi_advanced || 0
    }));
  } catch (error) {
    console.error('Error fetching MPI history:', error);
    return [];
  }
}

/**
 * Get exercise-specific MPI benchmarks
 */
export async function getExerciseBenchmarks(userId: string): Promise<MPIExerciseBenchmark[]> {
  try {
    const { data, error } = await supabase
      .from('mpi_exercise_benchmarks')
      .select('*')
      .eq('user_id', userId)
      .order('best_mpi', { ascending: false });

    if (error) throw error;

    return (data || []).map(item => ({
      exerciseName: item.exercise_name,
      currentMpi: item.current_mpi || 0,
      bestMpi: item.best_mpi || 0,
      bestMpiDate: item.best_mpi_date,
      sessionsCount: item.sessions_count || 0,
      trend7days: item.trend_7days,
      trend30days: item.trend_30days,
      stagnationAlert: item.stagnation_alert || false,
      deloadRecommended: item.deload_recommended || false
    }));
  } catch (error) {
    console.error('Error fetching exercise benchmarks:', error);
    return [];
  }
}

/**
 * Get rankings for a specific category
 */
export async function getMPIRankings(
  period: 'weekly' | 'monthly' | 'all_time' = 'all_time',
  category: 'overall' | 'age_group' | 'weight_class' | 'gym' = 'overall',
  categoryValue?: string,
  limit: number = 100
): Promise<MPIRanking[]> {
  try {
    let query = supabase
      .from('mpi_rankings')
      .select('user_id, rank_position, mpi_score, category_value')
      .eq('ranking_period', period)
      .eq('ranking_category', category)
      .order('rank_position', { ascending: true })
      .limit(limit);

    if (categoryValue) {
      query = query.eq('category_value', categoryValue);
    }

    const { data, error } = await query;

    if (error) throw error;

    return (data || []).map(item => ({
      userId: item.user_id,
      rankPosition: item.rank_position,
      mpiScore: item.mpi_score,
      categoryValue: item.category_value
    }));
  } catch (error) {
    console.error('Error fetching MPI rankings:', error);
    return [];
  }
}

/**
 * Get user's rank in a specific category
 */
export async function getUserRank(
  userId: string,
  period: 'weekly' | 'monthly' | 'all_time' = 'all_time',
  category: 'overall' | 'age_group' | 'weight_class' | 'gym' = 'overall'
): Promise<{ rank: number; totalUsers: number; percentile: number } | null> {
  try {
    const { data, error } = await supabase
      .from('mpi_rankings')
      .select('rank_position')
      .eq('user_id', userId)
      .eq('ranking_period', period)
      .eq('ranking_category', category)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Get total users in this category
    const { count } = await supabase
      .from('mpi_rankings')
      .select('*', { count: 'exact', head: true })
      .eq('ranking_period', period)
      .eq('ranking_category', category);

    const totalUsers = count || 0;
    const percentile = totalUsers > 0
      ? Math.round(((totalUsers - data.rank_position) / totalUsers) * 100)
      : 0;

    return {
      rank: data.rank_position,
      totalUsers,
      percentile
    };
  } catch (error) {
    console.error('Error fetching user rank:', error);
    return null;
  }
}

/**
 * Calculate session summary and save to database
 */
export async function calculateSessionSummary(
  userId: string,
  workoutHistoryId: string
): Promise<{ success: boolean; summary?: MPISessionSummary; error?: any }> {
  try {
    // Get all MPI scores for this session
    const { data: scores, error: scoresError } = await supabase
      .from('mpi_scores')
      .select('*')
      .eq('workout_history_id', workoutHistoryId);

    if (scoresError) throw scoresError;
    if (!scores || scores.length === 0) {
      return { success: false, error: 'No MPI scores found for this session' };
    }

    // Calculate summary statistics
    const totalSets = scores.length;
    const avgMpiBasic = scores.reduce((sum, s) => sum + s.mpi_basic, 0) / totalSets;
    const maxMpiBasic = Math.max(...scores.map(s => s.mpi_basic));
    const avgMpiAdvanced = scores.reduce((sum, s) => sum + s.mpi_advanced, 0) / totalSets;
    const maxMpiAdvanced = Math.max(...scores.map(s => s.mpi_advanced));

    // Calculate performance indices
    const explosivityIndex = Math.min(100, (scores.reduce((sum, s) => sum + s.avg_concentric_velocity, 0) / totalSets) * 100);
    const qualityIndex = Math.min(100, (scores.reduce((sum, s) => sum + s.amplitude_factor * s.regularity_factor, 0) / totalSets) * 100);
    const enduranceIndex = Math.min(100, (totalSets / 30) * 100); // Normalized to 30 sets max

    // Save summary
    const { data: summary, error: summaryError } = await supabase
      .from('mpi_session_summaries')
      .insert({
        user_id: userId,
        workout_history_id: workoutHistoryId,
        session_date: new Date().toISOString(),
        total_sets: totalSets,
        avg_mpi_basic: avgMpiBasic,
        max_mpi_basic: maxMpiBasic,
        avg_mpi_advanced: avgMpiAdvanced,
        max_mpi_advanced: maxMpiAdvanced,
        explosivity_index: explosivityIndex,
        endurance_index: enduranceIndex,
        quality_index: qualityIndex
      })
      .select()
      .single();

    if (summaryError) throw summaryError;

    return {
      success: true,
      summary: {
        id: summary.id,
        userId: summary.user_id,
        workoutHistoryId: summary.workout_history_id,
        sessionDate: summary.session_date,
        totalSets: summary.total_sets,
        avgMpiBasic: summary.avg_mpi_basic,
        maxMpiBasic: summary.max_mpi_basic,
        avgMpiAdvanced: summary.avg_mpi_advanced,
        maxMpiAdvanced: summary.max_mpi_advanced,
        explosivityIndex: summary.explosivity_index,
        enduranceIndex: summary.endurance_index,
        qualityIndex: summary.quality_index
      }
    };
  } catch (error) {
    console.error('Error calculating session summary:', error);
    return { success: false, error };
  }
}

/**
 * Enregistre le Power Index d'une séance terminée.
 *
 * Seules les séries mesurées par le VRAI boîtier (source « ble ») sont prises en compte :
 * les données du simulateur ne doivent jamais alimenter les records ni le classement.
 * Met à jour : mpi_scores (déclenche le recalcul du profil MPI), mpi_session_summaries
 * et mpi_exercise_benchmarks.
 */
export async function saveSessionMPI(
  userId: string,
  workoutHistoryId: string,
  exercises: {
    name: string;
    sets: {
      setNumber: number;
      weight: number;
      sensor?: { source: string; meanVelocity: number; romPercent: number; repVelocities: number[]; mpi: MPIScore | null };
    }[];
  }[],
  bodyWeightKg: number | null
): Promise<{ saved: number }> {
  if (!bodyWeightKg || bodyWeightKg <= 0) return { saved: 0 };

  const rows = exercises.flatMap((ex) =>
    ex.sets
      .filter((set) => set.sensor?.source === 'ble' && set.sensor.mpi && set.weight > 0)
      .map((set) => ({
        user_id: userId,
        workout_history_id: workoutHistoryId,
        exercise_name: ex.name,
        set_number: set.setNumber,
        load_kg: set.weight,
        avg_concentric_velocity: set.sensor!.meanVelocity,
        body_weight_kg: bodyWeightKg,
        amplitude_factor: calculateAmplitudeFactor(set.sensor!.romPercent),
        regularity_factor: calculateRegularityFactor(set.sensor!.repVelocities),
        mpi_basic: set.sensor!.mpi!.basic,
        mpi_advanced: set.sensor!.mpi!.advanced,
        timestamp: new Date().toISOString(),
      }))
  );

  if (rows.length === 0) return { saved: 0 };

  const { error } = await supabase.from('mpi_scores').insert(rows);
  if (error) {
    console.error('Error saving session MPI:', error);
    return { saved: 0 };
  }

  await calculateSessionSummary(userId, workoutHistoryId);

  // Références par exercice (record, dernière valeur, tendance simple).
  const byExercise = new Map<string, number[]>();
  rows.forEach((r) => byExercise.set(r.exercise_name, [...(byExercise.get(r.exercise_name) ?? []), r.mpi_basic]));

  for (const [exerciseName, values] of byExercise) {
    const current = values.reduce((a, b) => a + b, 0) / values.length;
    const { data: existing } = await supabase
      .from('mpi_exercise_benchmarks')
      .select('best_mpi, current_mpi, sessions_count')
      .eq('user_id', userId)
      .eq('exercise_name', exerciseName)
      .maybeSingle();

    const previous = existing?.current_mpi ?? null;
    const best = Math.max(existing?.best_mpi ?? 0, ...values);
    const trend = previous === null ? 'stable' : current > previous * 1.03 ? 'improving' : current < previous * 0.97 ? 'declining' : 'stable';

    await supabase.from('mpi_exercise_benchmarks').upsert(
      {
        user_id: userId,
        exercise_name: exerciseName,
        current_mpi: Math.round(current * 1000) / 1000,
        best_mpi: best,
        best_mpi_date: best > (existing?.best_mpi ?? 0) ? new Date().toISOString() : undefined,
        sessions_count: (existing?.sessions_count ?? 0) + 1,
        trend_7days: trend,
        stagnation_alert: await detectPlateau(userId, exerciseName),
        deload_recommended: await shouldRecommendDeload(userId, exerciseName),
        last_updated: new Date().toISOString(),
      },
      { onConflict: 'user_id,exercise_name' }
    );
  }

  return { saved: rows.length };
}

// ============================================================================
// PERFORMANCE ANALYSIS
// ============================================================================

/**
 * Detect if user is experiencing a plateau
 */
export async function detectPlateau(
  userId: string,
  exerciseName: string,
  thresholdDays: number = 14
): Promise<boolean> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - thresholdDays);

    const { data, error } = await supabase
      .from('mpi_scores')
      .select('mpi_basic, timestamp')
      .eq('user_id', userId)
      .eq('exercise_name', exerciseName)
      .gte('timestamp', startDate.toISOString())
      .order('timestamp', { ascending: true });

    if (error) throw error;
    if (!data || data.length < 5) return false;

    // Calculate trend: if variation is less than 5%, consider it a plateau
    const scores = data.map(d => d.mpi_basic);
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const maxDeviation = Math.max(...scores.map(s => Math.abs(s - mean) / mean));

    return maxDeviation < 0.05; // Less than 5% variation
  } catch (error) {
    console.error('Error detecting plateau:', error);
    return false;
  }
}

/**
 * Check if deload is recommended
 */
export async function shouldRecommendDeload(
  userId: string,
  exerciseName: string,
  periodDays: number = 7
): Promise<boolean> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - periodDays);

    const { data, error } = await supabase
      .from('mpi_scores')
      .select('mpi_basic, timestamp')
      .eq('user_id', userId)
      .eq('exercise_name', exerciseName)
      .gte('timestamp', startDate.toISOString())
      .order('timestamp', { ascending: true });

    if (error) throw error;
    if (!data || data.length < 3) return false;

    // Check if MPI is consistently declining
    let decliningCount = 0;
    for (let i = 1; i < data.length; i++) {
      if (data[i].mpi_basic < data[i - 1].mpi_basic) {
        decliningCount++;
      }
    }

    const declineRatio = decliningCount / (data.length - 1);
    return declineRatio > 0.7; // More than 70% of sessions show decline
  } catch (error) {
    console.error('Error checking deload recommendation:', error);
    return false;
  }
}

export default {
  calculateBasicMPI,
  calculateAdvancedMPI,
  calculateMPIScores,
  calculateAmplitudeFactor,
  calculateRegularityFactor,
  saveMPIScore,
  getUserMPIProfile,
  getMPIHistory,
  getExerciseBenchmarks,
  getMPIRankings,
  getUserRank,
  calculateSessionSummary,
  detectPlateau,
  shouldRecommendDeload
};
