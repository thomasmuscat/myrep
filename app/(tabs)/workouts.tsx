import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, Modal, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bluetooth, Search, Plus, ChevronRight, Clock, Play, Archive, Sparkles, Brain, X, Dumbbell, Activity, Zap, Target, Flame, Trash2, CalendarCheck } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { getAllWorkouts, WorkoutWithExercises, archiveWorkout, getWorkoutHistory, getProgramNames, deleteProgram } from '../../components/WorkoutStorage';
import { programProgress, type ProgramProgress } from '../../components/programPlan';


// Component to render the appropriate category icon
function CategoryIcon({ name, color }: { name: string, color: string }) {
  const size = 28;

  switch (name) {
    case 'Force':
      return <Dumbbell size={size} color={color} strokeWidth={2.5} />;
    case 'Masse':
      return <Flame size={size} color={color} strokeWidth={2.5} />;
    case 'Tonicité':
      return <Target size={size} color={color} strokeWidth={2.5} />;
    case 'Endurance':
      return <Activity size={size} color={color} strokeWidth={2.5} />;
    case 'Explosivité':
      return <Zap size={size} color={color} strokeWidth={2.5} />;
    default:
      return <Dumbbell size={size} color={color} strokeWidth={2.5} />;
  }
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

export default function WorkoutsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [workouts, setWorkouts] = useState<WorkoutWithExercises[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCategoryWorkoutsModal, setShowCategoryWorkoutsModal] = useState(false);
  const [categoryWorkouts, setCategoryWorkouts] = useState<WorkoutWithExercises[]>([]);
  const [programs, setPrograms] = useState<ProgramProgress[]>([]);
  
  // Charger les séances enregistrées
  const loadWorkouts = async () => {
    try {
      setLoading(true);
      const [savedWorkouts, history, programNames] = await Promise.all([
        getAllWorkouts(),
        getWorkoutHistory(),
        getProgramNames(),
      ]);
      setWorkouts(savedWorkouts);
      setPrograms(programProgress(savedWorkouts, history, programNames));
    } catch (error) {
      console.error('Erreur lors du chargement des séances:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Utiliser useFocusEffect pour recharger les séances à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadWorkouts();
      return () => {
        // Nettoyage si nécessaire
      };
    }, [])
  );
  
  // Filtrer les séances en fonction de la recherche
  const query = searchQuery.trim().toLowerCase();
  // Les séances d'un programme sont regroupées dans « Mes programmes » (sauf pendant une recherche).
  const filteredWorkouts = workouts.filter(workout =>
    (query ? true : !workout.programId) && (
      workout.name.toLowerCase().includes(query) ||
      (workout.description ?? '').toLowerCase().includes(query))
  );

  const confirmDeleteProgram = (program: ProgramProgress) => {
    Alert.alert(
      'Supprimer le programme',
      `Supprimer « ${program.name} » et ses ${program.total} séances ? Ton historique est conservé.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProgram(program.programId);
              loadWorkouts();
            } catch {
              Alert.alert('Erreur', 'Le programme n\'a pas pu être supprimé.');
            }
          },
        },
      ]
    );
  };
  
  // Calculer le nombre de séances par catégorie
  const categoryCounts = workouts.reduce((counts, workout) => {
    counts[workout.category] = (counts[workout.category] || 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  
  const workoutCategories = [
    { name: 'Force', color: '#648564', count: categoryCounts['Force'] || 0 },
    { name: 'Masse', color: '#7A9A7A', count: categoryCounts['Masse'] || 0 },
    { name: 'Tonicité', color: '#8BAD8B', count: categoryCounts['Tonicité'] || 0 },
    { name: 'Endurance', color: '#9CBF9C', count: categoryCounts['Endurance'] || 0 },
    { name: 'Explosivité', color: '#ADC9AD', count: categoryCounts['Explosivité'] || 0 },
  ];
  
  // Séances recommandées par l'IA
  const aiRecommendedWorkouts = [
    {
      name: 'Programme Personnalisé',
      description: 'Séance optimisée pour vos objectifs et votre niveau actuel',
      level: 'Adaptatif',
      duration: '45-60 min'
    },
    {
      name: 'Progression Intelligente',
      description: 'Séance qui s\'adapte à votre progression et évite les plateaux',
      level: 'Tous niveaux',
      duration: '30-45 min'
    }
  ];

  // Naviguer vers la page de création de séance
  const goToCreateWorkout = () => {
    router.push('/workout/create');
  };

  // Démarrer une séance
  const startWorkout = (workoutId: string) => {
    router.push(`/workout/${workoutId}`);
  };

  // Archiver une séance (la supprimer mais la conserver dans l'historique)
  const handleArchiveWorkout = (workoutId: string, workoutName: string) => {
    Alert.alert(
      'Archiver la séance',
      `Voulez-vous archiver la séance "${workoutName}" ? Elle sera supprimée de la liste mais conservée dans l'historique et les statistiques.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Archiver',
          style: 'default',
          onPress: async () => {
            try {
              const archived = await archiveWorkout(workoutId);
              if (!archived) {
                Alert.alert('Erreur', 'La séance n\'a pas pu être archivée.');
                return;
              }
              setWorkouts(prev => prev.filter(w => w.id !== workoutId));
            } catch (error) {
              console.error('Archivage impossible :', error);
            }
          }
        }
      ]
    );
  };

  // Naviguer vers la page de connexion d'appareil
  const goToConnectDevice = () => {
    router.push('/workout/connect-device');
  };

  // Naviguer vers la page du coach IA
  const goToAiCoach = () => {
    router.push('/workout/ai-coach');
  };

  // Afficher les séances d'une catégorie spécifique
  const showWorkoutsByCategory = (categoryName: string) => {
    const workoutsInCategory = workouts.filter(workout => workout.category === categoryName);
    setSelectedCategory(categoryName);
    setCategoryWorkouts(workoutsInCategory);
    setShowCategoryWorkoutsModal(true);
  };

  // Rendu d'une séance dans la liste des séances par catégorie
  const renderCategoryWorkoutItem = ({ item }: { item: WorkoutWithExercises }) => (
    <TouchableOpacity 
      style={styles.categoryWorkoutItem}
      onPress={() => {
        setShowCategoryWorkoutsModal(false);
        startWorkout(item.id);
      }}
    >
      <View style={styles.categoryWorkoutContent}>
        <View 
          style={[
            styles.workoutColorTag, 
            { backgroundColor: getCategoryColor(item.category) }
          ]} 
        />
        <View style={styles.workoutInfo}>
          <Text style={styles.workoutName}>{item.name}</Text>
          <Text style={styles.workoutDescription} numberOfLines={2}>{item.description}</Text>
          
          <View style={styles.workoutMeta}>
            <View style={styles.metaItem}>
              <Clock size={14} color="#666" />
              <Text style={styles.metaText}>{item.duration_minutes || 0} min</Text>
            </View>
            <View style={styles.metaItem}>
              <Dumbbell size={14} color="#666" />
              <Text style={styles.metaText}>{item.exercises?.length || 0} exercices</Text>
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Exercices</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={goToConnectDevice}
            accessibilityLabel="Boîtier MyRep"
          >
            <Bluetooth size={20} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.createButton} onPress={goToCreateWorkout}>
            <Plus size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={styles.searchContainer}>
        <Search size={20} color="#8E8E93" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher des exercices"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#8E8E93"
        />
      </View>
      
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Catégories</Text>
          </View>
          
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContainer}
          >
            {workoutCategories.map((category, index) => (
              <TouchableOpacity
                key={index}
                style={styles.categoryCard}
                onPress={() => showWorkoutsByCategory(category.name)}
              >
                <View style={[styles.categoryIcon, { backgroundColor: category.color }]}>
                  <CategoryIcon name={category.name} color="#fff" />
                </View>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryCount}>{category.count} exercices</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
        
        {programs.length > 0 && !query && (
          <Animated.View entering={FadeInDown.delay(150).springify()}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Mes programmes</Text>
            </View>
            {programs.map(program => {
              const percent = program.total ? Math.round((program.done / program.total) * 100) : 0;
              return (
                <View key={program.programId} style={styles.programCard}>
                  <View style={styles.programHeader}>
                    <CalendarCheck size={18} color="#648564" />
                    <Text style={styles.programName} numberOfLines={1}>{program.name}</Text>
                    <TouchableOpacity onPress={() => confirmDeleteProgram(program)} accessibilityLabel="Supprimer le programme">
                      <Trash2 size={18} color="#999" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.programBar}>
                    <View style={[styles.programBarFill, { width: `${percent}%` }]} />
                  </View>
                  <Text style={styles.programMeta}>{program.done} / {program.total} séances faites</Text>
                  {program.next ? (
                    <TouchableOpacity style={styles.programNext} onPress={() => startWorkout(program.next!.id)}>
                      <View style={styles.programNextInfo}>
                        <Text style={styles.programNextLabel}>Prochaine séance</Text>
                        <Text style={styles.programNextName} numberOfLines={1}>{program.next.name}</Text>
                      </View>
                      <View style={styles.playButton}>
                        <Play size={16} color="#fff" fill="#fff" />
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.programDone}>Programme terminé, bravo ! Demande la suite à ton coach IA.</Text>
                  )}
                </View>
              );
            })}
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Mes séances</Text>
            <TouchableOpacity onPress={goToCreateWorkout}>
              <Text style={styles.seeAllText}>Créer</Text>
            </TouchableOpacity>
          </View>
          
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#648564" />
              <Text style={styles.loadingText}>Chargement des séances...</Text>
            </View>
          ) : filteredWorkouts.length > 0 ? (
            filteredWorkouts.map((workout) => (
              <View key={workout.id} style={styles.workoutCardWrapper}>
                <TouchableOpacity 
                  style={styles.workoutCard}
                  onPress={() => startWorkout(workout.id)}
                >
                  <View style={styles.workoutCardContent}>
                    <View 
                      style={[
                        styles.workoutColorTag, 
                        { backgroundColor: getCategoryColor(workout.category) }
                      ]} 
                    />
                    <View style={styles.workoutInfo}>
                      <Text style={styles.workoutName}>{workout.name}</Text>
                      <Text style={styles.workoutLastPerformed}>{workout.category}</Text>
                      
                      <View style={styles.workoutMeta}>
                        <View style={styles.metaItem}>
                          <Clock size={14} color="#666" />
                          <Text style={styles.metaText}>{workout.duration_minutes || 0} min</Text>
                        </View>
                        <View style={styles.metaItem}>
                          <Dumbbell size={14} color="#666" />
                          <Text style={styles.metaText}>{workout.exercises?.length || 0} exercices</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.workoutActions}>
                      <TouchableOpacity
                        style={styles.archiveButton}
                        onPress={() => {
                          handleArchiveWorkout(workout.id, workout.name);
                        }}
                      >
                        <Archive size={18} color="#FF9500" />
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.playButton}
                        onPress={() => startWorkout(workout.id)}
                      >
                        <Play size={16} color="#fff" fill="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                Aucune séance trouvée. Créez votre première séance !
              </Text>
              <TouchableOpacity 
                style={styles.createEmptyButton}
                onPress={goToCreateWorkout}
              >
                <Text style={styles.createEmptyButtonText}>Créer une séance</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
        
        <Animated.View entering={FadeInDown.delay(300).springify()}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Coach IA</Text>
          </View>
          
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredContainer}
          >
            {aiRecommendedWorkouts.map((workout, index) => (
              <TouchableOpacity
                key={index}
                style={styles.featuredCard}
                onPress={() => goToAiCoach()}
              >
                <LinearGradient
                  colors={index % 2 === 0 ? ['#648564', '#192D19'] : ['#4E6B4E', '#2F4A2F']}
                  style={styles.featuredImage}
                />
                <View style={styles.featuredOverlay}>
                  <View style={styles.aiCoachBadge}>
                    <Brain size={14} color="#fff" />
                    <Text style={styles.aiCoachBadgeText}>IA</Text>
                  </View>
                  <View style={styles.featuredContent}>
                    <Text style={styles.featuredName}>{workout.name}</Text>
                    <Text style={styles.featuredDescription}>{workout.description}</Text>
                    
                    <View style={styles.featuredMeta}>
                      <View style={styles.featuredBadge}>
                        <Sparkles size={12} color="#FFD700" />
                        <Text style={styles.featuredBadgeText}>{workout.level}</Text>
                      </View>
                      <View style={styles.featuredDuration}>
                        <Clock size={12} color="#fff" />
                        <Text style={styles.featuredDurationText}>{workout.duration}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
        
        <Animated.View entering={FadeInDown.delay(400).springify()}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Connectez votre appareil MyRep</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.connectCard}
            onPress={goToConnectDevice}
          >
            <View style={styles.connectContent}>
              <View style={styles.connectIconContainer}>
                <View style={styles.connectIcon}>
                  <View style={styles.connectIconInner} />
                </View>
              </View>
              <View style={styles.connectInfo}>
                <Text style={styles.connectTitle}>Améliorez vos entraînements</Text>
                <Text style={styles.connectDescription}>
                  Connectez votre appareil MyRep pour suivre automatiquement les répétitions et analyser votre forme
                </Text>
              </View>
            </View>
            <ChevronRight size={20} color="#648564" />
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      {/* Modal pour afficher les séances d'une catégorie */}
      <Modal
        visible={showCategoryWorkoutsModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCategoryWorkoutsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.categoryWorkoutsModalContainer}>
            <View style={styles.categoryWorkoutsModalHeader}>
              <TouchableOpacity 
                style={styles.categoryWorkoutsModalCloseButton}
                onPress={() => setShowCategoryWorkoutsModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
              <Text style={styles.categoryWorkoutsModalTitle}>
                Séances {selectedCategory}
              </Text>
              <View style={styles.categoryWorkoutsModalHeaderSpacer} />
            </View>
            
            {categoryWorkouts.length > 0 ? (
              <FlatList
                data={categoryWorkouts}
                renderItem={renderCategoryWorkoutItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.categoryWorkoutsModalList}
              />
            ) : (
              <View style={styles.categoryWorkoutsEmptyContainer}>
                <Text style={styles.categoryWorkoutsEmptyText}>
                  Aucune séance trouvée dans cette catégorie
                </Text>
                <TouchableOpacity 
                  style={styles.createEmptyButton}
                  onPress={() => {
                    setShowCategoryWorkoutsModal(false);
                    goToCreateWorkout();
                  }}
                >
                  <Text style={styles.createEmptyButtonText}>Créer une séance</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  programCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  programHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  programName: {
    flex: 1,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: '#1E1E1E',
  },
  programBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8F5E9',
    overflow: 'hidden',
  },
  programBarFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#648564',
  },
  programMeta: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    color: '#666',
    marginTop: 6,
  },
  programNext: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  programNextInfo: {
    flex: 1,
    marginRight: 10,
  },
  programNextLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: '#8E8E93',
  },
  programNextName: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: '#333',
  },
  programDone: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: '#648564',
    marginTop: 12,
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 15,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Ibrand',
    color: '#333',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  createButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 15,
    height: 50,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    color: '#333',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 10,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#333',
  },
  seeAllText: {
    fontSize: 14,
    color: '#648564',
  },
  categoriesContainer: {
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  categoryCard: {
    width: 130,
    height: 130,
    borderRadius: 20,
    padding: 16,
    marginHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  categoryIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
    textAlign: 'center',
  },
  categoryCount: {
    fontSize: 12,
    color: '#888',
    fontWeight: '500',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 15,
    textAlign: 'center',
  },
  createEmptyButton: {
    backgroundColor: '#648564',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  createEmptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  workoutCardWrapper: {
    marginHorizontal: 20,
    marginBottom: 10,
  },
  workoutCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  workoutCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  workoutColorTag: {
    width: 4,
    height: '100%',
    borderRadius: 2,
    marginRight: 15,
  },
  workoutInfo: {
    flex: 1,
  },
  workoutName: {
    fontSize: 16,
    fontFamily: 'Ibrand',
    color: '#333',
    marginBottom: 4,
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
  workoutActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  archiveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 149, 0, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featuredContainer: {
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  featuredCard: {
    width: 280,
    height: 160,
    borderRadius: 12,
    marginHorizontal: 5,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
  },
  featuredOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  aiCoachBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7B68EE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  aiCoachBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 5,
  },
  featuredContent: {
    padding: 15,
  },
  featuredName: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#fff',
    marginBottom: 5,
  },
  featuredDescription: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 10,
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginRight: 10,
  },
  featuredBadgeText: {
    fontSize: 10,
    color: '#fff',
    marginLeft: 4,
  },
  featuredDuration: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featuredDurationText: {
    fontSize: 10,
    color: '#fff',
    marginLeft: 4,
  },
  connectCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: 20,
  },
  connectContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  connectIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  connectIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#648564',
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectIconInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'white',
  },
  connectInfo: {
    flex: 1,
  },
  connectTitle: {
    fontFamily: 'Ibrand',
    fontSize: 16,
    color: '#333',
    marginBottom: 5,
  },
  connectDescription: {
    fontSize: 12,
    color: '#666',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  categoryWorkoutsModalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    paddingBottom: 20,
  },
  categoryWorkoutsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  categoryWorkoutsModalTitle: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#333',
    textAlign: 'center',
  },
  categoryWorkoutsModalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryWorkoutsModalHeaderSpacer: {
    width: 40,
  },
  categoryWorkoutsModalList: {
    padding: 20,
  },
  categoryWorkoutItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 15,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  categoryWorkoutContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  workoutDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  categoryWorkoutsEmptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  categoryWorkoutsEmptyText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  }
});