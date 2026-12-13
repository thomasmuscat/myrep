import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert, ImageBackground, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Play, Calendar, Clock, Award, ChevronRight, Activity, Weight, TrendingUp, ChartBar as BarChart, Repeat, Calendar as CalendarIcon, Sparkles } from 'lucide-react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { getCurrentUser } from '../../components/SupabaseAuthService';
import { getProfile } from '../../components/SupabaseProfileService';
import { getRecentTrophies, RecentTrophy, checkAndUpdateTrophies } from '../../components/TrophySystem';
import { TrophyTier } from '../../components/TrophyIcons';
import * as WorkoutStorage from '../../components/WorkoutStorage';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const [greeting, setGreeting] = useState('');
  const [userName, setUserName] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [recentWorkouts, setRecentWorkouts] = useState<WorkoutStorage.WorkoutWithExercises[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutStorage.WorkoutHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentTrophies, setRecentTrophies] = useState<RecentTrophy[]>([]);
  const [weeklyProgress, setWeeklyProgress] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [activeDay, setActiveDay] = useState<number>(new Date().getDay());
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
  
  useEffect(() => {
    // Mettre à jour le message de bienvenue en fonction de l'heure
    const updateGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 6) setGreeting('Bonsoir');
      else if (hour < 12) setGreeting('Bonjour');
      else if (hour < 18) setGreeting('Bon après-midi');
      else setGreeting('Bonsoir');
    };
    
    // Mettre à jour le message immédiatement
    updateGreeting();
    
    // Configurer un intervalle pour mettre à jour le message toutes les heures
    const intervalId = setInterval(updateGreeting, 60 * 60 * 1000);
    
    // Formater la date actuelle
    const options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
    setCurrentDate(new Date().toLocaleDateString('fr-FR', options));
    
    // Nettoyer l'intervalle lors du démontage du composant
    return () => clearInterval(intervalId);
  }, []);

  // Charger les séances récentes et l'historique pour calculer les statistiques
  const loadRecentWorkoutsAndHistory = async () => {
    try {
      setLoading(true);
      
      // Vérifier et mettre à jour les trophées
      await checkAndUpdateTrophies();
      
      // Charger les séances (modèles)
      const allWorkouts = await WorkoutStorage.getAllWorkouts();

      // Trier par date de création (plus récent en premier)
      const sorted = allWorkouts.sort((a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );

      // Prendre les 3 premières séances
      setRecentWorkouts(sorted.slice(0, 3));
      
      // Charger l'historique des séances effectuées
      const history = await WorkoutStorage.getWorkoutHistory();
      setWorkoutHistory(history);
      
      // Calculer les statistiques en utilisant l'historique des séances
      calculateStats(history);
      
      // Calculer la progression hebdomadaire
      calculateWeeklyProgress(history);
      
      // Charger les trophées récents
      const trophies = await getRecentTrophies(2);
      console.log("Trophées récents chargés:", trophies);
      setRecentTrophies(trophies);
    } catch (error) {
      console.error('Erreur lors du chargement des séances récentes et de l\'historique:', error);
    } finally {
      setLoading(false);
    }
  };

  // Calculer les statistiques basées sur l'historique des séances
  const calculateStats = (history: WorkoutStorage.WorkoutHistory[]) => {
    // Calculer le nombre total de répétitions et le poids total
    let totalReps = 0;
    let totalWeight = 0;
    let totalDuration = 0;
    let maxWeight = 0;
    
    history.forEach(entry => {
      totalDuration += entry.duration;
      
      entry.exercises.forEach(exercise => {
        const repsPerExercise = exercise.sets * exercise.reps;
        totalReps += repsPerExercise;
        totalWeight += exercise.weight * repsPerExercise;
        
        // Trouver le poids maximum soulevé
        if (exercise.weight > maxWeight) {
          maxWeight = exercise.weight;
        }
      });
    });
    
    // Convertir le poids total en tonnes
    const totalWeightInTons = totalWeight / 1000;
    
    // Calculer le rapport poids-puissance (poids maximum / nombre total de répétitions)
    // Une formule simplifiée pour l'exemple
    const powerToWeightRatio = totalReps > 0 ? (maxWeight / (totalReps / 100)).toFixed(2) : 0;
    
    // Calculer la moyenne de séances par semaine
    const weeklyAverage = calculateWeeklyAverage(history);
    
    setStats({
      totalWeight: totalWeightInTons,
      totalDuration,
      powerToWeightRatio: Number(powerToWeightRatio),
      totalReps,
      totalWorkouts: history.length,
      weeklyAverage
     });
  };

  // Calculer la moyenne de séances par semaine
  const calculateWeeklyAverage = (history: WorkoutStorage.WorkoutHistory[]): number => {
    if (history.length === 0) return 0;
    
    // Trouver la date de la première séance
    const dates = history.map(entry => new Date(entry.date).getTime());
    const oldestDate = new Date(Math.min(...dates));
    const now = new Date();
    
    // Calculer le nombre de semaines depuis la première séance
    const msInWeek = 1000 * 60 * 60 * 24 * 7;
    const weeksDiff = Math.max(1, Math.ceil((now.getTime() - oldestDate.getTime()) / msInWeek));
    
    // Calculer la moyenne
    return parseFloat((history.length / weeksDiff).toFixed(1));
  };

  // Calculer la progression hebdomadaire
  const calculateWeeklyProgress = (history: WorkoutStorage.WorkoutHistory[]) => {
    // Initialiser un tableau pour compter les séances par jour de la semaine
    const daysOfWeek = [0, 0, 0, 0, 0, 0, 0]; // [Dimanche, Lundi, ..., Samedi]
    
    // Obtenir la date de début de la semaine actuelle (dimanche)
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Revenir au dimanche
    startOfWeek.setHours(0, 0, 0, 0);
    
    // Filtrer les séances de la semaine actuelle
    const thisWeekWorkouts = history.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= startOfWeek;
    });
    
    // Compter les séances par jour
    thisWeekWorkouts.forEach(entry => {
      const entryDate = new Date(entry.date);
      const dayOfWeek = entryDate.getDay(); // 0 = Dimanche, 1 = Lundi, etc.
      daysOfWeek[dayOfWeek]++;
    });
    
    // Mettre à jour l'état
    setWeeklyProgress(daysOfWeek);
    
    // Définir le jour actif (aujourd'hui)
    setActiveDay(today.getDay());
  };

  // Recharger les séances à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadRecentWorkoutsAndHistory();
      return () => {
        // Nettoyage si nécessaire
      };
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
      <ImageBackground
        source={{ uri: 'https://images.pexels.com/photos/1103833/pexels-photo-1103833.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2' }}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.5)']}
          style={styles.overlay}
        />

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
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80' }}
                  style={styles.profileImage}
                />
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
                          (index + 1) % 7 === activeDay ? styles.activeDayLabel : null
                        ]}
                      >
                        {day}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.progressBars}>
                    {weeklyProgress.slice(1).concat(weeklyProgress.slice(0, 1)).map((height, index) => {
                      const maxHeight = Math.max(...weeklyProgress);
                      const relativeHeight = maxHeight > 0 ? height / maxHeight : 0;

                      return (
                        <View key={index} style={styles.barWrapper}>
                          <View
                            style={[
                              styles.progressBar,
                              { height: `${relativeHeight * 100}%` },
                              (index + 1) % 7 === activeDay ? styles.activeBar : null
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
                          <Image
                            source={{ uri: trophy.imageUrl }}
                            style={styles.trophyIcon}
                            resizeMode="contain"
                          />
                        </View>
                        <Text style={styles.achievementTitle}>{trophy.name}</Text>
                        <Text style={styles.achievementDesc}>{trophy.description}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <>
                      <TouchableOpacity
                        style={styles.achievementCard}
                        onPress={() => router.push('/profile')}
                      >
                        <View style={styles.achievementIconContainer}>
                          <Award size={24} color="#FFD700" />
                        </View>
                        <Text style={styles.achievementTitle}>10K Reps</Text>
                        <Text style={styles.achievementDesc}>Complétez 10 000 répétitions</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.achievementCard}
                        onPress={() => router.push('/profile')}
                      >
                        <View style={styles.achievementIconContainer}>
                          <Activity size={24} color="#648564" />
                        </View>
                        <Text style={styles.achievementTitle}>Série</Text>
                        <Text style={styles.achievementDesc}>7 jours consécutifs</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </Animated.View>

            </View>
          </ScrollView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

// Custom Dumbbell icon for the workout card
function DumbbellIcon({ size, color }: { size: number, color: string }) {
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ 
        width: size * 0.8, 
        height: size * 0.2, 
        backgroundColor: color,
        borderRadius: size * 0.1,
      }} />
      <View style={{ 
        position: 'absolute',
        left: 0,
        width: size * 0.25,
        height: size * 0.5,
        backgroundColor: color,
        borderRadius: size * 0.1,
      }} />
      <View style={{ 
        position: 'absolute',
        right: 0,
        width: size * 0.25,
        height: size * 0.5,
        backgroundColor: color,
        borderRadius: size * 0.1,
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 16,
    fontWeight: '700',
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
    fontSize: 18,
    fontWeight: '700',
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