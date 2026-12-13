import { supabase } from './SupabaseClient';

export interface PerformanceMetrics {
  exercise_name: string;
  avg_weight: number;
  max_weight: number;
  total_volume: number;
  avg_reps: number;
  avg_amplitude: number;
  performance_trend: 'improving' | 'stable' | 'declining';
}

export interface WorkoutPerformanceData {
  recent_sessions: Array<{
    workout_name: string;
    completed_at: string;
    duration_minutes: number;
    performance_score: number;
    exercises_completed: number;
  }>;
  exercise_metrics: PerformanceMetrics[];
  overall_trend: 'improving' | 'stable' | 'declining';
  total_workouts: number;
  total_volume_last_30_days: number;
  avg_session_duration: number;
}

export interface ExerciseHistory {
  exercise_name: string;
  sessions: Array<{
    date: string;
    sets_completed: number;
    reps: number[];
    weights: number[];
    amplitude: number[];
    volume: number;
  }>;
  best_performance: {
    max_weight: number;
    max_volume: number;
    max_reps: number;
  };
  recent_trend: 'improving' | 'stable' | 'declining';
}

class PerformanceAnalyticsService {
  private static instance: PerformanceAnalyticsService;

  private constructor() {}

  public static getInstance(): PerformanceAnalyticsService {
    if (!PerformanceAnalyticsService.instance) {
      PerformanceAnalyticsService.instance = new PerformanceAnalyticsService();
    }
    return PerformanceAnalyticsService.instance;
  }

  public async getUserPerformanceData(userId: string, daysBack: number = 30): Promise<WorkoutPerformanceData> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);

    const { data: sessions, error: sessionsError } = await supabase
      .from('workout_sessions')
      .select(`
        id,
        workout_id,
        completed_at,
        duration_minutes,
        performance_score,
        workouts!inner(name)
      `)
      .eq('user_id', userId)
      .not('completed_at', 'is', null)
      .gte('completed_at', cutoffDate.toISOString())
      .order('completed_at', { ascending: false })
      .limit(20);

    if (sessionsError) throw sessionsError;

    const sessionIds = sessions?.map(s => s.id) || [];

    const { data: exerciseLogs, error: logsError } = await supabase
      .from('exercise_logs')
      .select(`
        session_id,
        exercise_id,
        sets_completed,
        reps_completed,
        weight_used,
        amplitude_percentage,
        exercises!inner(name)
      `)
      .in('session_id', sessionIds);

    if (logsError) throw logsError;

    const exerciseMetrics = this.calculateExerciseMetrics(exerciseLogs || []);

    const recentSessions = await Promise.all(
      (sessions || []).map(async (session: any) => {
        const sessionLogs = (exerciseLogs || []).filter((log: any) => log.session_id === session.id);
        return {
          workout_name: session.workouts.name,
          completed_at: session.completed_at,
          duration_minutes: session.duration_minutes || 0,
          performance_score: session.performance_score || 0,
          exercises_completed: sessionLogs.length,
        };
      })
    );

    const totalVolume = exerciseMetrics.reduce((sum, metric) => sum + metric.total_volume, 0);
    const avgDuration = recentSessions.reduce((sum, s) => sum + s.duration_minutes, 0) / (recentSessions.length || 1);

    const overallTrend = this.calculateOverallTrend(exerciseMetrics);

    return {
      recent_sessions: recentSessions,
      exercise_metrics: exerciseMetrics,
      overall_trend: overallTrend,
      total_workouts: recentSessions.length,
      total_volume_last_30_days: totalVolume,
      avg_session_duration: avgDuration,
    };
  }

  public async getExerciseHistory(userId: string, exerciseName: string, limit: number = 10): Promise<ExerciseHistory | null> {
    const { data: sessions, error: sessionsError } = await supabase
      .from('workout_sessions')
      .select('id, completed_at')
      .eq('user_id', userId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(limit);

    if (sessionsError) throw sessionsError;
    if (!sessions || sessions.length === 0) return null;

    const sessionIds = sessions.map(s => s.id);

    const { data: logs, error: logsError } = await supabase
      .from('exercise_logs')
      .select(`
        session_id,
        sets_completed,
        reps_completed,
        weight_used,
        amplitude_percentage,
        exercises!inner(name)
      `)
      .in('session_id', sessionIds)
      .eq('exercises.name', exerciseName);

    if (logsError) throw logsError;
    if (!logs || logs.length === 0) return null;

    const sessionData = logs.map((log: any) => {
      const session = sessions.find(s => s.id === log.session_id);
      const reps = log.reps_completed || [];
      const weights = log.weight_used || [];
      const amplitude = log.amplitude_percentage || [];

      const volume = reps.reduce((sum: number, rep: number, idx: number) => {
        return sum + (rep * (weights[idx] || 0));
      }, 0);

      return {
        date: session?.completed_at || '',
        sets_completed: log.sets_completed || 0,
        reps,
        weights,
        amplitude,
        volume,
      };
    });

    const allWeights = sessionData.flatMap(s => s.weights);
    const allReps = sessionData.flatMap(s => s.reps);
    const allVolumes = sessionData.map(s => s.volume);

    const bestPerformance = {
      max_weight: Math.max(...allWeights, 0),
      max_volume: Math.max(...allVolumes, 0),
      max_reps: Math.max(...allReps, 0),
    };

    const recentTrend = this.calculateTrendFromSessions(sessionData);

    return {
      exercise_name: exerciseName,
      sessions: sessionData,
      best_performance: bestPerformance,
      recent_trend: recentTrend,
    };
  }

  public async getLastWorkoutData(userId: string, workoutId?: string): Promise<any> {
    let query = supabase
      .from('workout_sessions')
      .select(`
        id,
        completed_at,
        duration_minutes,
        workout_id,
        workouts!inner(name)
      `)
      .eq('user_id', userId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(1);

    if (workoutId) {
      query = query.eq('workout_id', workoutId);
    }

    const { data: sessions, error: sessionsError } = await query;

    if (sessionsError) throw sessionsError;
    if (!sessions || sessions.length === 0) return null;

    const lastSession = sessions[0];

    const { data: logs, error: logsError } = await supabase
      .from('exercise_logs')
      .select(`
        exercise_id,
        sets_completed,
        reps_completed,
        weight_used,
        amplitude_percentage,
        exercises!inner(name)
      `)
      .eq('session_id', lastSession.id);

    if (logsError) throw logsError;

    return {
      session: lastSession,
      exercises: logs || [],
    };
  }

  private calculateExerciseMetrics(logs: any[]): PerformanceMetrics[] {
    const exerciseMap = new Map<string, any[]>();

    logs.forEach((log: any) => {
      const exerciseName = log.exercises.name;
      if (!exerciseMap.has(exerciseName)) {
        exerciseMap.set(exerciseName, []);
      }
      exerciseMap.get(exerciseName)!.push(log);
    });

    const metrics: PerformanceMetrics[] = [];

    exerciseMap.forEach((exerciseLogs, exerciseName) => {
      const allWeights: number[] = [];
      const allReps: number[] = [];
      const allAmplitudes: number[] = [];
      let totalVolume = 0;

      exerciseLogs.forEach(log => {
        const reps = log.reps_completed || [];
        const weights = log.weight_used || [];
        const amplitudes = log.amplitude_percentage || [];

        allWeights.push(...weights.filter((w: number) => w > 0));
        allReps.push(...reps.filter((r: number) => r > 0));
        allAmplitudes.push(...amplitudes.filter((a: number) => a > 0));

        reps.forEach((rep: number, idx: number) => {
          totalVolume += rep * (weights[idx] || 0);
        });
      });

      const avgWeight = allWeights.length > 0 ? allWeights.reduce((a, b) => a + b, 0) / allWeights.length : 0;
      const maxWeight = allWeights.length > 0 ? Math.max(...allWeights) : 0;
      const avgReps = allReps.length > 0 ? allReps.reduce((a, b) => a + b, 0) / allReps.length : 0;
      const avgAmplitude = allAmplitudes.length > 0 ? allAmplitudes.reduce((a, b) => a + b, 0) / allAmplitudes.length : 0;

      metrics.push({
        exercise_name: exerciseName,
        avg_weight: Math.round(avgWeight * 10) / 10,
        max_weight: Math.round(maxWeight * 10) / 10,
        total_volume: Math.round(totalVolume),
        avg_reps: Math.round(avgReps * 10) / 10,
        avg_amplitude: Math.round(avgAmplitude * 10) / 10,
        performance_trend: 'stable',
      });
    });

    return metrics;
  }

  private calculateOverallTrend(metrics: PerformanceMetrics[]): 'improving' | 'stable' | 'declining' {
    const trends = metrics.map(m => m.performance_trend);
    const improvingCount = trends.filter(t => t === 'improving').length;
    const decliningCount = trends.filter(t => t === 'declining').length;

    if (improvingCount > decliningCount) return 'improving';
    if (decliningCount > improvingCount) return 'declining';
    return 'stable';
  }

  private calculateTrendFromSessions(sessions: any[]): 'improving' | 'stable' | 'declining' {
    if (sessions.length < 2) return 'stable';

    const recentVolumes = sessions.slice(0, Math.ceil(sessions.length / 2)).map(s => s.volume);
    const olderVolumes = sessions.slice(Math.ceil(sessions.length / 2)).map(s => s.volume);

    const recentAvg = recentVolumes.reduce((a, b) => a + b, 0) / recentVolumes.length;
    const olderAvg = olderVolumes.reduce((a, b) => a + b, 0) / olderVolumes.length;

    if (recentAvg > olderAvg * 1.1) return 'improving';
    if (recentAvg < olderAvg * 0.9) return 'declining';
    return 'stable';
  }

  public formatPerformanceForAI(performanceData: WorkoutPerformanceData): string {
    const { recent_sessions, exercise_metrics, overall_trend, total_workouts, total_volume_last_30_days } = performanceData;

    let summary = `Données de performance utilisateur (30 derniers jours):\n\n`;
    summary += `- Nombre total de séances: ${total_workouts}\n`;
    summary += `- Volume total levé: ${total_volume_last_30_days} kg\n`;
    summary += `- Tendance générale: ${overall_trend === 'improving' ? 'en progression' : overall_trend === 'declining' ? 'en baisse' : 'stable'}\n\n`;

    if (recent_sessions.length > 0) {
      summary += `Dernières séances:\n`;
      recent_sessions.slice(0, 3).forEach((session, idx) => {
        summary += `${idx + 1}. ${session.workout_name} - ${session.duration_minutes}min - ${session.exercises_completed} exercices\n`;
      });
      summary += `\n`;
    }

    if (exercise_metrics.length > 0) {
      summary += `Performances par exercice:\n`;
      exercise_metrics.slice(0, 5).forEach(metric => {
        summary += `- ${metric.exercise_name}: `;
        summary += `${metric.avg_weight}kg en moyenne, `;
        summary += `max ${metric.max_weight}kg, `;
        summary += `${metric.avg_reps} reps en moyenne\n`;
      });
    }

    return summary;
  }
}

export default PerformanceAnalyticsService;
