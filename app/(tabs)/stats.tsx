import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, Clock, Activity, Dumbbell, Trash2 } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { heroGradient } from '@/constants/theme';
import { useFocusEffect } from 'expo-router';
import { getWorkoutHistory, WorkoutHistory, deleteHistoryEntry } from '../../components/WorkoutStorage';
import { StrengthCard } from '../../components/progress/VelocityCards';
import { summarizeHistory, exerciseReps, exerciseSets } from '../../components/WorkoutMetrics';


// Périodes pour l'historique
const timePeriods = ['Semaine', 'Mois', 'Année', 'Tout'];

export default function HistoryScreen() {
  const [selectedPeriod, setSelectedPeriod] = useState('Semaine');
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPeriodSelector, setShowPeriodSelector] = useState(false);

  console.log('📊 Stats screen rendered');
  
  // Charger l'historique
  const loadWorkoutHistory = async () => {
    try {
      setLoading(true);
      
      // Charger l'historique des séances effectuées
      const history = await getWorkoutHistory();
      
      // Trier par date (plus récent en premier)
      const sortedHistory = history.sort((a, b) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      
      setWorkoutHistory(sortedHistory);
    } catch (error) {
      console.error('Erreur lors du chargement de l\'historique:', error);
    } finally {
      setLoading(false);
    }
  };

  // Recharger l'historique à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadWorkoutHistory();
      return () => {
        // Nettoyage si nécessaire
      };
    }, [])
  );

  // Filtrer l'historique en fonction de la période sélectionnée
  const getFilteredHistory = () => {
    const now = new Date();
    
    switch (selectedPeriod) {
      case 'Semaine':
        // Séances de la semaine en cours
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7)); // semaine du lundi
        startOfWeek.setHours(0, 0, 0, 0);
        
        return workoutHistory.filter(item => 
          new Date(item.date) >= startOfWeek
        );
        
      case 'Mois':
        // Séances du mois en cours
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        
        return workoutHistory.filter(item => 
          new Date(item.date) >= startOfMonth
        );
        
      case 'Année':
        // Séances de l'année en cours
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        
        return workoutHistory.filter(item => 
          new Date(item.date) >= startOfYear
        );
        
      case 'Tout':
      default:
        // Toutes les séances
        return workoutHistory;
    }
  };

  // Statistiques de la période, calculées sur les séries réellement effectuées.
  const calculateTotalStats = () => {
    const summary = summarizeHistory(getFilteredHistory());
    return {
      workouts: summary.workouts,
      exercises: summary.exercises,
      sets: summary.sets,
      reps: summary.reps,
      duration: summary.minutes
    };
  };

  // Formater la date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  // Supprimer une entrée de l'historique
  const handleDeleteHistoryEntry = (historyId: string) => {
    console.log('🗑️ handleDeleteHistoryEntry appelé pour:', historyId);
    Alert.alert(
      'Supprimer de l\'historique',
      'Voulez-vous supprimer cette séance de l\'historique ? Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            console.log('🗑️ Bouton Supprimer cliqué');
            try {
              console.log('🗑️ Appel de deleteHistoryEntry...');
              // Auparavant un « succès » était affiché même quand la base refusait la suppression
              // (aucune politique RLS DELETE sur workout_history).
              const deleted = await deleteHistoryEntry(historyId);
              if (!deleted) {
                Alert.alert('Suppression impossible', 'Cette séance n\'a pas pu être supprimée. Réessayez plus tard.');
                return;
              }
              setWorkoutHistory(prev => prev.filter(item => item.id !== historyId));
            } catch (error) {
              console.error('🗑️ Erreur lors de la suppression de l\'historique:', error);
            }
          }
        }
      ]
    );
  };

  // Statistiques totales
  const totalStats = calculateTotalStats();

  return (
    <View style={styles.container}>
      {/* Dégradé aux couleurs MyRep à la place d'une photo externe (Pexels/Imgur) : plus de fond vide hors ligne ni de droits incertains. */}
      <LinearGradient colors={heroGradient} style={styles.backgroundImage}>

        <SafeAreaView style={styles.safeArea}>
          <View style={styles.header}>
            <Text style={styles.title}>Historique</Text>
            <View style={styles.headerControls}>
              <View style={styles.periodSelectorContainer}>
                <TouchableOpacity
                  style={styles.periodSelector}
                  onPress={() => setShowPeriodSelector(!showPeriodSelector)}
                >
                  <Text style={styles.periodText}>{selectedPeriod}</Text>
                  <ChevronDown size={14} color="#fff" />
                </TouchableOpacity>
            
            {showPeriodSelector && (
              <View style={styles.periodDropdown}>
                {timePeriods.map((period, index) => (
                  <TouchableOpacity 
                    key={index}
                    style={[
                      styles.periodOption,
                      selectedPeriod === period && styles.periodOptionSelected
                    ]}
                    onPress={() => {
                      setSelectedPeriod(period);
                      setShowPeriodSelector(false);
                    }}
                  >
                    <Text 
                      style={[
                        styles.periodOptionText,
                        selectedPeriod === period && styles.periodOptionTextSelected
                      ]}
                    >
                      {period}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.whiteContentContainer}>
          <Animated.View entering={FadeInDown.delay(80).springify()}>
            <View style={{ marginHorizontal: 24 }}>
              <StrengthCard history={workoutHistory} />
            </View>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <View style={styles.historyStatsCard}>
              <View style={styles.historyStatsRow}>
              <View style={styles.historyStatItem}>
                <Text style={styles.historyStatValue}>{totalStats.workouts}</Text>
                <Text style={styles.historyStatLabel}>Séances</Text>
              </View>
              <View style={styles.historyStatItem}>
                <Text style={styles.historyStatValue}>{totalStats.exercises}</Text>
                <Text style={styles.historyStatLabel}>Exercices</Text>
              </View>
              <View style={styles.historyStatItem}>
                <Text style={styles.historyStatValue}>{totalStats.sets}</Text>
                <Text style={styles.historyStatLabel}>Séries</Text>
              </View>
            </View>
            <View style={styles.historyStatsRow}>
              <View style={styles.historyStatItem}>
                <Text style={styles.historyStatValue}>{totalStats.reps}</Text>
                <Text style={styles.historyStatLabel}>Répétitions</Text>
              </View>
              <View style={styles.historyStatItem}>
                <Text style={styles.historyStatValue}>{totalStats.duration} min</Text>
                <Text style={styles.historyStatLabel}>Durée totale</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Historique {selectedPeriod.toLowerCase()}
            </Text>
          </View>
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#648564" />
              <Text style={styles.loadingText}>Chargement de l'historique...</Text>
            </View>
          ) : getFilteredHistory().length > 0 ? (
            // Affichage de l'historique des séances effectuées
            getFilteredHistory().map((historyItem: WorkoutHistory) => (
              <View key={historyItem.id} style={styles.historyWorkoutCard}>
                <View style={styles.historyWorkoutHeader}>
                  <Text style={styles.historyWorkoutName}>{historyItem.workoutName}</Text>
                  <Text style={styles.historyWorkoutDate}>{formatDate(historyItem.date)}</Text>
                </View>
                
                <View style={styles.historyWorkoutStats}>
                  <View style={styles.historyWorkoutStat}>
                    <Clock size={16} color="#9CA3AF" />
                    <Text style={styles.historyWorkoutStatText}>{historyItem.duration} min</Text>
                  </View>
                  <View style={styles.historyWorkoutStat}>
                    <Dumbbell size={16} color="#9CA3AF" />
                    <Text style={styles.historyWorkoutStatText}>{historyItem.exercises.length} exercices</Text>
                  </View>
                  <View style={styles.historyWorkoutStat}>
                    <Activity size={16} color="#9CA3AF" />
                    <Text style={styles.historyWorkoutStatText}>
                      {historyItem.exercises.reduce((total, ex) => total + exerciseReps(ex), 0)} répétitions
                    </Text>
                  </View>
                </View>
                
                <View style={styles.historyWorkoutExercises}>
                  <Text style={styles.historyWorkoutExercisesTitle}>Exercices réalisés:</Text>
                  {historyItem.exercises.slice(0, 3).map((exercise, idx) => (
                    <Text key={idx} style={styles.historyWorkoutExerciseItem}>
                      • {exercise.name} : {exercise.performed_sets?.length
                        ? exercise.performed_sets.map(set => set.weight > 0 ? `${set.reps}×${set.weight} kg` : `${set.reps}`).join(' · ')
                        : `${exerciseSets(exercise)} × ${exercise.reps}${exercise.weight > 0 ? ` (${exercise.weight} kg)` : ''}`}
                    </Text>
                  ))}
                  {historyItem.exercises.length > 3 && (
                    <Text style={styles.historyWorkoutExerciseMore}>
                      +{historyItem.exercises.length - 3} autres exercices
                    </Text>
                  )}
                </View>
                
                <View style={styles.historyWorkoutFooter}>
                  <View style={styles.historyWorkoutCategory}>
                    <Text style={[
                      styles.historyWorkoutCategoryText,
                      { color: getCategoryColor(historyItem.category) }
                    ]}>
                      {historyItem.category}
                    </Text>
                  </View>
                  
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => {
                      console.log('👆 Clic sur bouton supprimer');
                      handleDeleteHistoryEntry(historyItem.id);
                    }}
                  >
                    <Trash2 size={16} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyHistoryContainer}>
              <Text style={styles.emptyHistoryText}>
                Aucune entrée d'historique trouvée pour cette période
              </Text>
            </View>
          )}
        </Animated.View>
        </View>
      </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

// Fonction pour obtenir la couleur en fonction de la catégorie
function getCategoryColor(category: string) {
  switch (category) {
    case 'Force':
      return '#8BAD8B';
    case 'Masse':
      return '#A8C3A8';
    case 'Tonicité':
      return '#C6DBC6';
    case 'Endurance':
      return '#D8E8D8';
    case 'Explosivité':
      return '#B8D0B8';
    default:
      return '#8BAD8B';
  }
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
  whiteContentContainer: {
    backgroundColor: '#F8F9FA',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: 10,
    paddingTop: 20,
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 32,
    fontFamily: 'Ibrand',
    color: '#fff',
    fontWeight: '700',
    marginBottom: 12,
  },
  headerControls: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  periodSelectorContainer: {
    position: 'relative',
  },
  periodSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  periodText: {
    fontSize: 13,
    color: '#fff',
    marginRight: 6,
    fontFamily: 'Ibrand',
    fontWeight: '600',
  },
  periodDropdown: {
    position: 'absolute',
    top: 38,
    left: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
    zIndex: 10,
    minWidth: 140,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  periodOption: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 5,
  },
  periodOptionSelected: {
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
  },
  periodOptionText: {
    fontSize: 14,
    color: '#333',
    fontFamily: 'Ibrand',
  },
  periodOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  historyStatsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 24,
    marginBottom: 20,
    padding: 20,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  historyStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  historyStatItem: {
    alignItems: 'center',
    flex: 1,
  },
  historyStatValue: {
    fontSize: 22,
    fontFamily: 'Ibrand',
    color: '#648564',
    marginBottom: 6,
    fontWeight: '700',
  },
  historyStatLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Ibrand',
    color: '#1A1A1A',
    fontWeight: '700',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 10,
  },
  emptyHistoryContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 24,
    marginBottom: 15,
    padding: 20,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  historyWorkoutCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 24,
    marginBottom: 16,
    padding: 18,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  historyWorkoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyWorkoutName: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#1A1A1A',
    marginBottom: 4,
    fontWeight: '700',
  },
  historyWorkoutDate: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  historyWorkoutStats: {
    flexDirection: 'row',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  historyWorkoutStat: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  historyWorkoutStatText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 5,
  },
  historyWorkoutExercises: {
    marginBottom: 15,
  },
  historyWorkoutExercisesTitle: {
    fontSize: 14,
    fontFamily: 'Ibrand',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  historyWorkoutExerciseItem: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  historyWorkoutExerciseMore: {
    fontSize: 12,
    color: '#648564',
    marginTop: 4,
  },
  historyWorkoutFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyWorkoutCategory: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyWorkoutCategoryText: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(100, 133, 100, 0.3)',
  },
  deleteButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.2)',
  },
});