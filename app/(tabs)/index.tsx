import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Award, ChevronRight, Activity, Play, Plus, Weight, TrendingUp } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, heroGradient, radius } from '@/constants/theme';
import { getCurrentUser } from '../../components/SupabaseAuthService';
import { getProfile } from '../../components/SupabaseProfileService';
import { getRecentTrophies, RecentTrophy } from '../../components/TrophySystem';
import TrophyBadge from '../../components/TrophyBadge';
import * as WorkoutStorage from '../../components/WorkoutStorage';
import { summarizeHistory, weeklyAverage, currentWeekByDay } from '../../components/WorkoutMetrics';
import HomeInsights from '../../components/home/HomeInsights';

export default function HomeScreen() {
  const [userName, setUserName] = useState('');
  const [recentWorkouts, setRecentWorkouts] = useState<WorkoutStorage.WorkoutWithExercises[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentTrophies, setRecentTrophies] = useState<RecentTrophy[]>([]);
  const [allHistory, setAllHistory] = useState<WorkoutStorage.WorkoutHistory[]>([]);
  const [allWorkouts, setAllWorkouts] = useState<WorkoutStorage.WorkoutWithExercises[]>([]);
  const [programNames, setProgramNames] = useState<Record<string, string>>({});
  const [weeklyProgress, setWeeklyProgress] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  /** Index du jour courant, lundi = 0. */
  const [activeDay, setActiveDay] = useState<number>((new Date().getDay() + 6) % 7);
  const [stats, setStats] = useState({
    totalWeight: 0,
    totalDuration: 0,
    powerToWeightRatio: 0,
    totalReps: 0,
    totalWorkouts: 0,
    weeklyAverage: 0
  });
  
  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const user = await getCurrentUser();
        if (user) {
          const profile = await getProfile(user.id);
          if (profile && profile.full_name) {
            setUserName(profile.full_name);
          } else {
            setUserName('Athlète');
          }
        } else {
          setUserName('Athlète');
        }
      } catch (error) {
        console.error('Erreur lors du chargement du profil utilisateur:', error);
        setUserName('Athlète');
      }
    };

    loadUserProfile();
  }, []);
  
  // Horloge rafraîchie toutes les minutes : salutation et date en sont dérivées.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(intervalId);
  }, []);
  const hour = now.getHours();
  const greeting = hour < 6 ? 'Bonsoir' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  const currentDate = now.toLocaleDateString('fr-FR', { weekday: 'long', month: 'long', day: 'numeric' });

  // Charger les séances récentes et l'historique pour calculer les statistiques
  const loadRecentWorkoutsAndHistory = async () => {
    try {
      setLoading(true);
      
      // Vérifier et mettre à jour les trophées
      
      // Charger les séances (modèles)
      const allWorkouts = await WorkoutStorage.getAllWorkouts();

      // Trier par date de création (plus récent en premier)
      const sorted = allWorkouts.sort((a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );

      // Prendre les 3 premières séances (hors séances de programme, montrées dans « Séance du jour »)
      setRecentWorkouts(sorted.filter((w) => !w.programId).slice(0, 3));
      setAllWorkouts(sorted);
      WorkoutStorage.getProgramNames().then(setProgramNames).catch(() => {});
      
      // Charger l'historique des séances effectuées
      const history = await WorkoutStorage.getWorkoutHistory();
      setAllHistory(history);
      
      // Calculer les statistiques en utilisant l'historique des séances
      calculateStats(history);
      
      // Calculer la progression hebdomadaire
      calculateWeeklyProgress(history);
      
      // Charger les trophées récents
      const trophies = await getRecentTrophies(2);
      setRecentTrophies(trophies);
    } catch (error) {
      console.error('Erreur lors du chargement des séances récentes et de l\'historique:', error);
    } finally {
      setLoading(false);
    }
  };

  // Statistiques calculées à partir des séries RÉELLEMENT effectuées (module partagé).
  const calculateStats = (history: WorkoutStorage.WorkoutHistory[]) => {
    const summary = summarizeHistory(history);
    setStats({
      totalWeight: summary.volumeKg / 1000,
      totalDuration: summary.minutes,
      // L'ancien « rapport poids-puissance » (charge max ÷ reps/100) n'avait pas de sens
      // physique et n'était pas affiché : il est retiré.
      powerToWeightRatio: 0,
      totalReps: summary.reps,
      totalWorkouts: summary.workouts,
      weeklyAverage: weeklyAverage(history),
    });
  };

  // Séances par jour de la semaine en cours (lundi → dimanche).
  const calculateWeeklyProgress = (history: WorkoutStorage.WorkoutHistory[]) => {
    setWeeklyProgress(currentWeekByDay(history));
    setActiveDay((new Date().getDay() + 6) % 7);
  };

  // Recharger les séances à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadRecentWorkoutsAndHistory();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Démarrer une séance
  const startWorkout = (workoutId: string) => {
    router.push(`/workout/${workoutId}`);
  };

  // Obtenir la couleur du niveau de trophée
  const getTrophyTierColor = (tier: string): string => {
    switch (tier) {
      case 'Bronze': return '#CD7F32';
      case 'Silver': return '#C0C0C0';
      case 'Gold': return '#FFD700';
      case 'Platinum': return '#E5E4E2';
      default: return '#CD7F32';
    }
  };

  return (
    <View style={styles.container}>
      {/* Dégradé aux couleurs MyRep à la place d'une photo externe (Pexels/Imgur) : plus de fond vide hors ligne ni de droits incertains. */}
      <LinearGradient colors={heroGradient} style={styles.backgroundImage}>

        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.header}>
              <View>
                <Text style={styles.greeting}>{greeting}, {userName}</Text>
                <Text style={styles.date}>{currentDate}</Text>
              </View>
              <TouchableOpacity style={styles.profileButton} onPress={() => router.push('/profile')}>
                <View style={[styles.profileImage, { backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ color: '#fff', fontFamily: 'Ibrand', fontSize: 18 }}>
                    {(userName || 'A').charAt(0).toUpperCase()}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            <Animated.View entering={FadeInDown.delay(100).springify()}>
              <View style={styles.heroCard}>
                <View style={styles.heroCircle}>
                  <Text style={styles.heroValue}>{stats.totalWeight.toFixed(1)}</Text>
                  <Text style={styles.heroUnit}>Tonnes</Text>
                </View>
                <View style={styles.heroSubtitle}>
                  <Text style={styles.heroSubtext}>Poids total soulevé</Text>
                </View>
              </View>
            </Animated.View>

            <View style={styles.whiteContentContainer}>
              <Animated.View entering={FadeInDown.delay(125).springify()}>
                <HomeInsights history={allHistory} workouts={allWorkouts} programNames={programNames} />
              </Animated.View>
              <Animated.View entering={FadeInDown.delay(150).springify()}>
                <View style={styles.statsRow}>
                  <View style={styles.statCard}>
                    <View style={styles.statIconContainer}>
                      <Weight size={20} color="#648564" />
                    </View>
                    <Text style={styles.statCardValue}>{stats.totalReps}</Text>
                    <Text style={styles.statCardLabel}>Répétitions</Text>
                  </View>

                  <View style={styles.statCard}>
                    <View style={styles.statIconContainer}>
                      <Activity size={20} color="#648564" />
                    </View>
                    <Text style={styles.statCardValue}>{stats.totalWorkouts}</Text>
                    <Text style={styles.statCardLabel}>Séances</Text>
                  </View>

                  <View style={styles.statCard}>
                    <View style={styles.statIconContainer}>
                      <TrendingUp size={20} color="#648564" />
                    </View>
                    <Text style={styles.statCardValue}>{stats.weeklyAverage}</Text>
                    <Text style={styles.statCardLabel}>Par semaine</Text>
                  </View>
                </View>
              </Animated.View>

              {/* Action principale de l'accueil : démarrer une séance (les séances étaient
                  chargées mais jamais affichées). */}
              <Animated.View entering={FadeInDown.delay(175).springify()}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Mes séances</Text>
                  <TouchableOpacity onPress={() => router.push('/workouts')}>
                    <Text style={styles.seeAllText}>Voir tout</Text>
                  </TouchableOpacity>
                </View>
                {!loading && recentWorkouts.length === 0 ? (
                  <TouchableOpacity style={styles.startCard} onPress={() => router.push('/workout/create')}>
                    <View style={styles.startIcon}>
                      <Plus size={20} color={colors.textOnPrimary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.startName}>Créer ma première séance</Text>
                      <Text style={styles.startMeta}>Choisissez vos exercices, charges et tempo</Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  recentWorkouts.map(workout => (
                    <TouchableOpacity key={workout.id} style={styles.startCard} onPress={() => startWorkout(workout.id)}>
                      <View style={styles.startIcon}>
                        <Play size={18} color={colors.textOnPrimary} fill={colors.textOnPrimary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.startName} numberOfLines={1}>{workout.name}</Text>
                        <Text style={styles.startMeta}>
                          {workout.exercises.length} exercice{workout.exercises.length > 1 ? 's' : ''}
                          {workout.duration_minutes ? ` · ${workout.duration_minutes} min` : ''}
                        </Text>
                      </View>
                      <ChevronRight size={20} color={colors.primary} />
                    </TouchableOpacity>
                  ))
                )}
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(200).springify()}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Progression</Text>
                  <TouchableOpacity onPress={() => router.push('/stats')}>
                    <Text style={styles.seeAllText}>Voir tout</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.progressCard} onPress={() => router.push('/stats')}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressCardTitle}>Régularité</Text>
                    <ChevronRight size={20} color="#648564" />
                  </View>

                <View style={styles.progressBarContainer}>
                  <View style={styles.progressDays}>
                    {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, index) => (
                      <Text
                        key={index}
                        style={[
                          styles.dayLabel,
                          index === activeDay ? styles.activeDayLabel : null
                        ]}
                      >
                        {day}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.progressBars}>
                    {weeklyProgress.map((height, index) => {
                      const maxHeight = Math.max(...weeklyProgress);
                      const relativeHeight = maxHeight > 0 ? height / maxHeight : 0;

                      return (
                        <View key={index} style={styles.barWrapper}>
                          <View
                            style={[
                              styles.progressBar,
                              { height: `${relativeHeight * 100}%` },
                              index === activeDay ? styles.activeBar : null
                            ]}
                          />
                        </View>
                      );
                    })}
                  </View>
                  </View>
                </TouchableOpacity>
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(250).springify()}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Réussites</Text>
                  <TouchableOpacity onPress={() => router.push('/profile')}>
                    <Text style={styles.seeAllText}>Voir tout</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.achievementsContainer}>
                  {recentTrophies && recentTrophies.length > 0 ? (
                    recentTrophies.map((trophy) => (
                      <TouchableOpacity
                        key={trophy.id}
                        style={styles.achievementCard}
                        onPress={() => router.push('/profile')}
                      >
                        <View style={[
                          styles.achievementIconContainer,
                          { backgroundColor: `${getTrophyTierColor(trophy.tier)}20` }
                        ]}>
                          <TrophyBadge category={trophy.category} tier={trophy.tier} size={24} />
                        </View>
                        <Text style={styles.achievementTitle}>{trophy.name}</Text>
                        <Text style={styles.achievementDesc}>{trophy.description}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    // Auparavant deux faux trophées étaient affichés ici même sans aucune séance.
                    <TouchableOpacity
                      style={styles.achievementCard}
                      onPress={() => router.push('/profile')}
                    >
                      <View style={styles.achievementIconContainer}>
                        <Award size={24} color="#648564" />
                      </View>
                      <Text style={styles.achievementTitle}>Premier trophée</Text>
                      <Text style={styles.achievementDesc}>Terminez une séance pour débloquer vos premiers trophées.</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </Animated.View>

            </View>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  startCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    marginHorizontal: 24,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  startIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startName: {
    fontFamily: fonts.title,
    fontSize: 17,
    color: colors.text,
  },
  startMeta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
  },
  greeting: {
    fontSize: 28,
    fontFamily: 'Ibrand',
    color: '#fff',
    fontWeight: '700',
  },
  date: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 6,
    fontWeight: '400',
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  heroCard: {
    marginHorizontal: 24,
    marginBottom: 20,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 24,
    alignItems: 'center',
    overflow: 'hidden',
  },
  heroCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(100, 133, 100, 0.3)',
    borderWidth: 3,
    borderColor: 'rgba(100, 133, 100, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroValue: {
    fontSize: 48,
    fontWeight: '700',
    color: '#fff',
    fontFamily: 'Ibrand',
  },
  heroUnit: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    fontWeight: '600',
  },
  heroSubtitle: {
    backgroundColor: 'rgba(100, 133, 100, 0.6)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  heroSubtext: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  whiteContentContainer: {
    backgroundColor: '#F8F9FA',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: 20,
    paddingTop: 20,
    paddingBottom: 120,
    minHeight: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statCardValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },
  resetStatsButton: {
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  resetStatsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    fontFamily: 'Ibrand',
  },
  seeAllText: {
    fontSize: 14,
    color: '#648564',
    fontWeight: '600',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  workoutCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: 10,
  },
  workoutCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  workoutIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  workoutInfo: {
    flex: 1,
  },
  workoutName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  workoutLastPerformed: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 8,
  },
  workoutMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  metaText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWorkoutsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: 10,
  },
  emptyWorkoutsText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
  },
  createWorkoutButton: {
    backgroundColor: '#648564',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  createWorkoutButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  achievementsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  achievementCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    width: '48%',
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  achievementIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  achievementTitle: {
    fontFamily: 'Ibrand',
    fontSize: 16,
    color: '#1A1A1A',
    marginBottom: 6,
  },
  achievementDesc: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 16,
  },
  trophyIcon: {
    width: 24,
    height: 24,
  },
  progressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 24,
    padding: 20,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  progressCardTitle: {
    fontFamily: 'Ibrand',
    fontSize: 18,
    color: '#1A1A1A',
  },
  progressBarContainer: {
    height: 120,
  },
  progressDays: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  dayLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    width: 20,
    textAlign: 'center',
    fontWeight: '500',
  },
  activeDayLabel: {
    color: '#648564',
    fontWeight: '700',
  },
  progressBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 80,
    paddingHorizontal: 10,
  },
  barWrapper: {
    width: 20,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  progressBar: {
    width: 12,
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    minHeight: 8,
  },
  activeBar: {
    backgroundColor: '#648564',
  },
});