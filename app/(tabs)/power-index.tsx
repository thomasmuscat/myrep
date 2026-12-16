import { useState, useCallback } from 'react';
import { getWorkoutHistory, WorkoutHistory } from '../../components/WorkoutStorage';
import { heroGradient } from '@/constants/theme';
import { OneRmCard } from '../../components/progress/VelocityCards';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrendingUp, Award, Zap, Target, Activity, Users, ChevronRight, Flame, BarChart3 } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, router } from 'expo-router';
import { getCurrentUser } from '../../components/SupabaseAuthService';
import {
  getUserMPIProfile,
  getMPIHistory,
  getExerciseBenchmarks,
  getUserRank,
  type MPIUserProfile,
  type MPIExerciseBenchmark
} from '../../components/MPICalculationService';


export default function PowerIndexScreen() {
  const [loading, setLoading] = useState(true);
  const [mpiProfile, setMpiProfile] = useState<MPIUserProfile | null>(null);
  const [mpiHistory, setMpiHistory] = useState<{ date: string; mpiBasic: number }[]>([]);
  const [exerciseBenchmarks, setExerciseBenchmarks] = useState<MPIExerciseBenchmark[]>([]);
  const [userRank, setUserRank] = useState<{ rank: number; totalUsers: number; percentile: number } | null>(null);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistory[]>([]);

  const loadMPIData = async () => {
    try {
      setLoading(true);
      const user = await getCurrentUser();
      if (!user) return;

      getWorkoutHistory().then(setWorkoutHistory).catch(() => {});
      const [profile, history, benchmarks, rank] = await Promise.all([
        getUserMPIProfile(user.id),
        getMPIHistory(user.id, 30),
        getExerciseBenchmarks(user.id),
        getUserRank(user.id, 'all_time', 'overall')
      ]);

      setMpiProfile(profile);
      setMpiHistory(history);
      setExerciseBenchmarks(benchmarks.slice(0, 5));
      setUserRank(rank);
    } catch (error) {
      console.error('Error loading MPI data:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadMPIData();
    }, [])
  );

  const getAthleteProfileColor = (profile: string) => {
    switch (profile) {
      case 'explosive': return '#FF6B35';
      case 'strength': return '#8B4513';
      case 'endurance': return '#3A86FF';
      case 'balanced': return '#06D6A0';
      default: return '#888';
    }
  };

  const getTrendColor = (trend: string | null) => {
    if (trend === 'improving') return '#06D6A0';
    if (trend === 'declining') return '#FF6B6B';
    return '#FFA500';
  };

  const getTrendIcon = (trend: string | null) => {
    if (trend === 'improving') return '↗';
    if (trend === 'declining') return '↘';
    return '→';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#648564" />
          <Text style={styles.loadingText}>Chargement du Power Index...</Text>
        </View>
      </SafeAreaView>
    );
  }


  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <Text style={styles.title}>MyRep Power Index</Text>
          <Text style={styles.subtitle}>Votre score biomécanique de performance</Text>
        </Animated.View>

        {/* Main MPI Score Card */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <LinearGradient
            colors={heroGradient}
            style={styles.mainScoreCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.scoreHeader}>
              <View style={styles.scoreInfo}>
                <Text style={styles.scoreLabel}>MPI Actuel</Text>
                <Text style={styles.scoreValue}>
                  {mpiProfile?.currentMpiRating?.toFixed(2) || '0.00'}
                </Text>
              </View>
              <View style={[styles.profileBadge, { backgroundColor: getAthleteProfileColor(mpiProfile?.athleteProfile || 'undefined') }]}>
                <AthleteProfileIcon profile={mpiProfile?.athleteProfile} />
              </View>
            </View>

            <View style={styles.scoreStats}>
              <View style={styles.statItem}>
                <Award size={16} color="#FFD700" />
                <Text style={styles.statLabel}>Record</Text>
                <Text style={styles.statValue}>{mpiProfile?.peakMpiBasic?.toFixed(2) || '0.00'}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <TrendingUp size={16} color="#06D6A0" />
                <Text style={styles.statLabel}>7 jours</Text>
                <Text style={styles.statValue}>{mpiProfile?.avgMpi7days?.toFixed(2) || '0.00'}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Activity size={16} color="#3A86FF" />
                <Text style={styles.statLabel}>30 jours</Text>
                <Text style={styles.statValue}>{mpiProfile?.avgMpi30days?.toFixed(2) || '0.00'}</Text>
              </View>
            </View>

            <View style={styles.profileSection}>
              <Text style={styles.profileLabel}>Profil Athlète</Text>
              <Text style={[styles.profileType, { color: getAthleteProfileColor(mpiProfile?.athleteProfile || 'undefined') }]}>
                {mpiProfile?.athleteProfile.toUpperCase() || 'UNDEFINED'}
              </Text>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* 1RM estimé à partir du profil charge-vitesse (boîtier) */}
        <Animated.View entering={FadeInDown.delay(150).duration(400)}>
          <OneRmCard history={workoutHistory} />
        </Animated.View>

        {/* Ranking Card */}
        {userRank && (
          <Animated.View entering={FadeInDown.delay(200).duration(400)}>
            <TouchableOpacity
              style={styles.rankingCard}
              onPress={() => router.push('/rankings/mpi')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={heroGradient}
                style={styles.rankingGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.rankingContent}>
                  <Users size={28} color="#FFD700" strokeWidth={2.5} />
                  <View style={styles.rankingInfo}>
                    <Text style={styles.rankingLabel}>Classement Global</Text>
                    <View style={styles.rankingStats}>
                      <Text style={styles.rankingPosition}>#{userRank.rank}</Text>
                      <Text style={styles.rankingSeparator}>/</Text>
                      <Text style={styles.rankingTotal}>{userRank.totalUsers}</Text>
                    </View>
                    <Text style={styles.rankingPercentile}>Top {100 - userRank.percentile}%</Text>
                  </View>
                  <ChevronRight size={24} color="#fff" />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* MPI History Graph Placeholder */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)} style={styles.graphCard}>
          <View style={styles.graphHeader}>
            <BarChart3 size={20} color="#648564" />
            <Text style={styles.graphTitle}>Évolution MPI (30 jours)</Text>
          </View>
          <View style={styles.graphPlaceholder}>
            <Text style={styles.graphPlaceholderText}>
              {mpiHistory.length > 0
                ? `${mpiHistory.length} sessions enregistrées`
                : 'Aucune donnée disponible'}
            </Text>
            {mpiHistory.length > 0 && (
              <View style={styles.simpleGraph}>
                {mpiHistory.slice(-7).map((item, index) => {
                  const maxMpi = Math.max(...mpiHistory.map(h => h.mpiBasic));
                  const height = maxMpi > 0 ? (item.mpiBasic / maxMpi) * 100 : 20;
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={[styles.bar, { height: `${height}%` }]} />
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </Animated.View>

        {/* Exercise Benchmarks */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Target size={20} color="#648564" />
            <Text style={styles.sectionTitle}>Top Exercices MPI</Text>
          </View>

          {exerciseBenchmarks.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                Aucun exercice enregistré. Commencez une séance pour générer vos données MPI!
              </Text>
            </View>
          ) : (
            exerciseBenchmarks.map((benchmark, index) => (
              <Animated.View
                key={benchmark.exerciseName}
                entering={FadeInDown.delay(450 + index * 50).duration(400)}
                style={styles.benchmarkCard}
              >
                <View style={styles.benchmarkHeader}>
                  <Text style={styles.benchmarkName}>{benchmark.exerciseName}</Text>
                  <View style={[styles.trendBadge, { backgroundColor: `${getTrendColor(benchmark.trend7days)}20` }]}>
                    <Text style={[styles.trendText, { color: getTrendColor(benchmark.trend7days) }]}>
                      {getTrendIcon(benchmark.trend7days)} {benchmark.trend7days || 'N/A'}
                    </Text>
                  </View>
                </View>

                <View style={styles.benchmarkStats}>
                  <View style={styles.benchmarkStat}>
                    <Text style={styles.benchmarkStatLabel}>Actuel</Text>
                    <Text style={styles.benchmarkStatValue}>{benchmark.currentMpi.toFixed(2)}</Text>
                  </View>
                  <View style={styles.benchmarkStat}>
                    <Text style={styles.benchmarkStatLabel}>Record</Text>
                    <Text style={[styles.benchmarkStatValue, styles.benchmarkBest]}>
                      {benchmark.bestMpi.toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.benchmarkStat}>
                    <Text style={styles.benchmarkStatLabel}>Sessions</Text>
                    <Text style={styles.benchmarkStatValue}>{benchmark.sessionsCount}</Text>
                  </View>
                </View>

                {(benchmark.stagnationAlert || benchmark.deloadRecommended) && (
                  <View style={styles.alertSection}>
                    {benchmark.stagnationAlert && (
                      <View style={[styles.alert, styles.alertWarning]}>
                        <Text style={styles.alertText}>⚠️ Plateau détecté</Text>
                      </View>
                    )}
                    {benchmark.deloadRecommended && (
                      <View style={[styles.alert, styles.alertDanger]}>
                        <Text style={styles.alertText}>🔻 Deload recommandé</Text>
                      </View>
                    )}
                  </View>
                )}
              </Animated.View>
            ))
          )}
        </Animated.View>

        {/* Info Card */}
        <Animated.View entering={FadeInDown.delay(500).duration(400)} style={styles.infoCard}>
          <Text style={styles.infoTitle}>📊 Comment fonctionne le MPI?</Text>
          <Text style={styles.infoText}>
            Le MyRep Power Index combine la charge, la vitesse d'exécution, la qualité d'amplitude
            et la régularité pour créer un score de performance universel et comparable.
          </Text>
          <Text style={styles.infoFormula}>
            MPI = (Charge × Vitesse × Amplitude × Régularité) / Poids corporel
          </Text>
        </Animated.View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

function AthleteProfileIcon({ profile }: { profile?: string }) {
  const props = { size: 24, color: '#fff', strokeWidth: 2.5 };
  switch (profile) {
    case 'explosive': return <Zap {...props} />;
    case 'strength': return <Flame {...props} />;
    case 'endurance': return <Activity {...props} />;
    default: return <Target {...props} />;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1a1a1a',
    marginBottom: 4,
    fontFamily: 'Ibrand',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  mainScoreCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  scoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  scoreInfo: {
    flex: 1,
  },
  scoreLabel: {
    fontSize: 14,
    color: '#aaa',
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  scoreValue: {
    fontSize: 56,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -2,
  },
  profileBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  scoreStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    marginBottom: 20,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 12,
  },
  statLabel: {
    fontSize: 11,
    color: '#aaa',
    marginTop: 8,
    marginBottom: 4,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  profileSection: {
    alignItems: 'center',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  profileLabel: {
    fontSize: 12,
    color: '#aaa',
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  profileType: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
  },
  rankingCard: {
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  rankingGradient: {
    padding: 20,
  },
  rankingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rankingInfo: {
    flex: 1,
    marginLeft: 16,
  },
  rankingLabel: {
    fontSize: 14,
    color: '#ddd',
    fontWeight: '600',
    marginBottom: 6,
  },
  rankingStats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  rankingPosition: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFD700',
  },
  rankingSeparator: {
    fontSize: 20,
    fontWeight: '600',
    color: '#999',
    marginHorizontal: 6,
  },
  rankingTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ccc',
  },
  rankingPercentile: {
    fontSize: 13,
    color: '#06D6A0',
    fontWeight: '700',
  },
  graphCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  graphHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  graphTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginLeft: 8,
    fontFamily: 'Ibrand',
  },
  graphPlaceholder: {
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  graphPlaceholderText: {
    fontSize: 14,
    color: '#888',
    fontWeight: '500',
  },
  simpleGraph: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-evenly',
    width: '100%',
    height: 100,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  barContainer: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginHorizontal: 2,
  },
  bar: {
    width: '100%',
    backgroundColor: '#648564',
    borderRadius: 4,
    minHeight: 8,
  },
  section: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
    marginLeft: 8,
    fontFamily: 'Ibrand',
  },
  emptyState: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  benchmarkCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  benchmarkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  benchmarkName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    flex: 1,
    fontFamily: 'Ibrand',
  },
  trendBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  benchmarkStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  benchmarkStat: {
    flex: 1,
    alignItems: 'center',
  },
  benchmarkStatLabel: {
    fontSize: 11,
    color: '#888',
    fontWeight: '600',
    marginBottom: 4,
  },
  benchmarkStatValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1a1a1a',
  },
  benchmarkBest: {
    color: '#FFD700',
  },
  alertSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  alert: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 6,
  },
  alertWarning: {
    backgroundColor: '#FFF3CD',
  },
  alertDanger: {
    backgroundColor: '#FFE5E5',
  },
  alertText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  infoCard: {
    backgroundColor: '#f0f7ff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#d0e7ff',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 12,
    fontFamily: 'Ibrand',
  },
  infoText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 22,
    marginBottom: 12,
  },
  infoFormula: {
    fontSize: 13,
    color: '#3A86FF',
    fontWeight: '700',
    fontFamily: 'monospace',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 40,
  },
});
