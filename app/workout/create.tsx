import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, Modal, FlatList, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Plus, Trash2, Search, X, ChevronRight, Zap } from 'lucide-react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Exercise, saveWorkout as saveWorkoutToStorage } from '../../components/WorkoutStorage';
import { getExercisesByCategory } from '../../components/ExerciseData';
import { trainingTechniques, TechniqueType } from '../../components/TrainingTechniques';
import TechniqueConfigModal from '../../components/TechniqueConfigModal';
import { TechniqueParameters } from '../../components/WorkoutStorage';

/** Identifiant local temporaire (avant enregistrement en base). */
const newLocalId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function CreateWorkoutScreen() {
  const [workoutName, setWorkoutName] = useState('');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isPublic, setIsPublic] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Force');
  const [restTimeBetweenExercises, setRestTimeBetweenExercises] = useState(90);
  const [isSaving, setIsSaving] = useState(false);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [showExerciseListModal, setShowExerciseListModal] = useState(false);
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [showTechniqueModal, setShowTechniqueModal] = useState(false);
  const [selectedExerciseForTechnique, setSelectedExerciseForTechnique] = useState<string | null>(null);
  const [showTechniqueConfigModal, setShowTechniqueConfigModal] = useState(false);
  const [configTechniqueType, setConfigTechniqueType] = useState<TechniqueType>(TechniqueType.STANDARD);

  // Categories with colors
  const categories = [
    { name: 'Force', color: '#8BAD8B' },
    { name: 'Masse', color: '#A8C3A8' },
    { name: 'Tonicité', color: '#C6DBC6' },
    { name: 'Endurance', color: '#D8E8D8' },
    { name: 'Explosivité', color: '#B8D0B8' },
  ];

  // Muscle groups for exercise selection
  const muscleGroups = [
    { id: 'pectoraux', name: 'Pectoraux' },
    { id: 'dos', name: 'Dos' },
    { id: 'epaules', name: 'Épaules' },
    { id: 'bras', name: 'Bras' },
    { id: 'jambes', name: 'Jambes' },
    { id: 'abdominaux', name: 'Abdominaux' },
  ];

  // Add a new exercise
  const addExercise = (exerciseData: any) => {
    const newExercise: Exercise = {
      id: newLocalId(),
      name: exerciseData.name,
      sets: 3,
      reps: 10,
      weight: 0,
      restTime: 60,
      imageUrl: exerciseData.imageUrl
    };
    setExercises([...exercises, newExercise]);
  };

  // Remove an exercise
  const removeExercise = (id: string) => {
    setExercises(exercises.filter(ex => ex.id !== id));
  };

  // Update exercise weight
  const updateExerciseWeight = (exerciseId: string, newWeight: number) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId ? { ...ex, weight: newWeight } : ex
    ));
  };

  // Handle weight modal confirm
  const handleWeightConfirm = () => {
    if (selectedExerciseId) {
      const weight = parseFloat(weightInput);
      if (!isNaN(weight)) {
        updateExerciseWeight(selectedExerciseId, weight);
      }
    }
    setShowWeightModal(false);
  };

  // Open weight modal for an exercise
  const openWeightModal = (exercise: Exercise) => {
    setSelectedExerciseId(exercise.id);
    setWeightInput(exercise.weight.toString());
    setShowWeightModal(true);
  };

  // Update exercise sets
  const updateExerciseSets = (exerciseId: string, change: number) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId 
        ? { ...ex, sets: Math.max(1, ex.sets + change) }
        : ex
    ));
  };

  // Update exercise reps
  const updateExerciseReps = (exerciseId: string, change: number) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId 
        ? { ...ex, reps: Math.max(1, ex.reps + change) }
        : ex
    ));
  };

  // Update exercise rest time
  // Tempo cible (excentrique-pause-concentrique-pause) : mesuré par le boîtier pendant la séance.
  const TEMPO_PRESETS: (string | null)[] = [null, '2-0-1-0', '3-0-1-0', '3-1-1-0', '4-0-1-0', '2-1-X-0'];
  const cycleExerciseTempo = (exerciseId: string) => {
    setExercises(exercises.map(ex => {
      if (ex.id !== exerciseId) return ex;
      const index = TEMPO_PRESETS.indexOf(ex.tempo ?? null);
      return { ...ex, tempo: TEMPO_PRESETS[(index + 1) % TEMPO_PRESETS.length] };
    }));
  };

  const updateExerciseRestTime = (exerciseId: string, change: number) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? { ...ex, restTime: Math.max(0, ex.restTime + change) }
        : ex
    ));
  };

  // Update exercise technique
  const updateExerciseTechnique = (exerciseId: string, techniqueType: TechniqueType, params?: TechniqueParameters, linkedExercises?: Exercise[]) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? { ...ex, techniqueType, techniqueParams: params, linkedExercises }
        : ex
    ));
  };

  // Handle technique selection
  const handleTechniqueSelection = (techniqueType: TechniqueType) => {
    setShowTechniqueModal(false);

    if (techniqueType === TechniqueType.STANDARD) {
      if (selectedExerciseForTechnique) {
        updateExerciseTechnique(selectedExerciseForTechnique, techniqueType);
      }
    } else {
      setConfigTechniqueType(techniqueType);
      setShowTechniqueConfigModal(true);
    }
  };

  // Handle technique config save
  const handleTechniqueConfigSave = (params: TechniqueParameters, linkedExercises?: Exercise[]) => {
    if (selectedExerciseForTechnique) {
      updateExerciseTechnique(selectedExerciseForTechnique, configTechniqueType, params, linkedExercises);
    }
  };

  // Open technique modal for an exercise
  const openTechniqueModal = (exerciseId: string) => {
    setSelectedExerciseForTechnique(exerciseId);
    setShowTechniqueModal(true);
  };

  // Get technique name for an exercise
  const getTechniqueName = (exercise: Exercise): string => {
    if (!exercise.techniqueType || exercise.techniqueType === TechniqueType.STANDARD) {
      return 'Standard';
    }
    const technique = trainingTechniques.find(t => t.type === exercise.techniqueType);
    return technique?.name || 'Standard';
  };

  // Calculate workout duration
  const calculateWorkoutDuration = (): number => {
    let totalDuration = 0;
    exercises.forEach(exercise => {
      // Time for each set (reps * 3 seconds per rep + rest time)
      const setDuration = (exercise.reps * 3) + exercise.restTime;
      totalDuration += setDuration * exercise.sets;
    });
    return Math.max(1, Math.round(totalDuration / 60)); // Convert to minutes
  };

  // Save workout
  const saveWorkout = async () => {
    if (!workoutName.trim()) {
      Alert.alert('Erreur', 'Veuillez donner un nom à votre séance');
      return;
    }

    if (exercises.length === 0) {
      Alert.alert('Erreur', 'Veuillez ajouter au moins un exercice');
      return;
    }

    try {
      setIsSaving(true);
      
      const workoutData = {
        name: workoutName,
        description: workoutDescription,
        duration: calculateWorkoutDuration(),
        exercises,
        isPublic,
        category: selectedCategory,
        restTimeBetweenExercises
      };
      
      await saveWorkoutToStorage(workoutData);

      router.back();
    } catch (error) {
      Alert.alert('Erreur', 'Une erreur est survenue lors de l\'enregistrement');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  // Render an exercise item
  const renderExerciseItem = (exercise: Exercise) => (
    <View key={exercise.id} style={styles.exerciseCard}>
      <View style={styles.exerciseHeader}>
        <Text style={styles.exerciseName}>{exercise.name}</Text>
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => removeExercise(exercise.id)}
        >
          <Trash2 size={20} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      {/* Technique Selector */}
      <TouchableOpacity
        style={styles.techniqueSelector}
        onPress={() => openTechniqueModal(exercise.id)}
      >
        <View style={styles.techniqueSelectorLeft}>
          <Zap size={16} color="#FF9500" />
          <Text style={styles.techniqueSelectorLabel}>Technique:</Text>
          <Text style={styles.techniqueSelectorValue}>{getTechniqueName(exercise)}</Text>
        </View>
        <ChevronRight size={16} color="#8E8E93" />
      </TouchableOpacity>

      {/* Linked Exercises */}
      {exercise.linkedExercises && exercise.linkedExercises.length > 0 && (
        <View style={styles.linkedExercisesContainer}>
          <Text style={styles.linkedExercisesTitle}>Exercices liés:</Text>
          {exercise.linkedExercises.map((linkedEx, index) => (
            <View key={linkedEx.id} style={styles.linkedExerciseItem}>
              <Text style={styles.linkedExerciseText}>
                {index + 2}. {linkedEx.name}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.exerciseControls}>
        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Séries</Text>
          <View style={styles.counterContainer}>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseSets(exercise.id, -1)}
            >
              <Text style={styles.counterButtonText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{exercise.sets}</Text>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseSets(exercise.id, 1)}
            >
              <Text style={styles.counterButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Répétitions</Text>
          <View style={styles.counterContainer}>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseReps(exercise.id, -1)}
            >
              <Text style={styles.counterButtonText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{exercise.reps}</Text>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseReps(exercise.id, 1)}
            >
              <Text style={styles.counterButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Poids (kg)</Text>
          <TouchableOpacity 
            style={styles.weightButton}
            onPress={() => openWeightModal(exercise)}
          >
            <Text style={styles.weightButtonText}>{exercise.weight}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Repos (sec)</Text>
          <View style={styles.counterContainer}>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseRestTime(exercise.id, -5)}
            >
              <Text style={styles.counterButtonText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{exercise.restTime}</Text>
            <TouchableOpacity 
              style={styles.counterButton}
              onPress={() => updateExerciseRestTime(exercise.id, 5)}
            >
              <Text style={styles.counterButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Tempo</Text>
          <TouchableOpacity
            style={styles.weightButton}
            onPress={() => cycleExerciseTempo(exercise.id)}
            accessibilityLabel="Changer le tempo cible"
          >
            <Text style={styles.weightButtonText}>{exercise.tempo ?? 'Libre'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Créer une séance</Text>
        <View style={styles.placeholderView} />
      </View>

      <ScrollView style={styles.scrollView}>
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Informations générales</Text>
            
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Nom de la séance"
                placeholderTextColor="#AAAAAA"
                value={workoutName}
                onChangeText={setWorkoutName}
              />
            </View>
            
            <View style={styles.inputContainer}>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Description (optionnelle)"
                placeholderTextColor="#AAAAAA"
                value={workoutDescription}
                onChangeText={setWorkoutDescription}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            <View style={styles.restBetweenExercisesContainer}>
              <Text style={styles.restBetweenExercisesLabel}>Repos entre les exercices (sec)</Text>
              <View style={styles.counterContainer}>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setRestTimeBetweenExercises(Math.max(0, restTimeBetweenExercises - 15))}
                >
                  <Text style={styles.counterButtonText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.counterValue}>{restTimeBetweenExercises}</Text>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setRestTimeBetweenExercises(restTimeBetweenExercises + 15)}
                >
                  <Text style={styles.counterButtonText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.switchContainer}>
              <Text style={styles.switchLabel}>Rendre cette séance publique</Text>
              <Switch
                value={isPublic}
                onValueChange={setIsPublic}
                trackColor={{ false: '#D1D1D6', true: '#648564' }}
                thumbColor="#fff"
              />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Catégorie</Text>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesContainer}
            >
              {categories.map((category, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={[
                    styles.categoryButton,
                    selectedCategory === category.name && { backgroundColor: category.color }
                  ]}
                  onPress={() => setSelectedCategory(category.name)}
                >
                  <Text 
                    style={[
                      styles.categoryButtonText,
                      selectedCategory === category.name && { color: '#fff' }
                    ]}
                  >
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).springify()}>
          <View style={styles.formSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Exercices</Text>
              <Text style={styles.exerciseCount}>{exercises.length} exercices</Text>
            </View>

            {exercises.map(renderExerciseItem)}

            <TouchableOpacity 
              style={styles.addExerciseButton}
              onPress={() => setShowExerciseModal(true)}
            >
              <Plus size={20} color="#fff" />
              <Text style={styles.addExerciseButtonText}>Ajouter un exercice</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.saveButton}
              onPress={saveWorkout}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Enregistrer la séance</Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Exercise Selection Modal */}
      <Modal
        visible={showExerciseModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowExerciseModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choisir un groupe musculaire</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowExerciseModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={muscleGroups}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.muscleGroupItem}
                  onPress={() => {
                    setSelectedMuscleGroup(item.id);
                    setShowExerciseModal(false);
                    setShowExerciseListModal(true);
                  }}
                >
                  <Text style={styles.muscleGroupName}>{item.name}</Text>
                  <ChevronRight size={20} color="#8E8E93" />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Exercise List Modal */}
      <Modal
        visible={showExerciseListModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowExerciseListModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <TouchableOpacity 
                style={styles.modalBackButton}
                onPress={() => {
                  setShowExerciseListModal(false);
                  setShowExerciseModal(true);
                }}
              >
                <ArrowLeft size={24} color="#333" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {muscleGroups.find(g => g.id === selectedMuscleGroup)?.name}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowExerciseListModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <Search size={20} color="#8E8E93" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher un exercice"
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#8E8E93"
              />
            </View>

            <FlatList
              data={getExercisesByCategory(selectedMuscleGroup)}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.exerciseItem}
                  onPress={() => {
                    addExercise(item);
                    setShowExerciseListModal(false);
                  }}
                >
                  <Text style={styles.exerciseItemName}>{item.name}</Text>
                  <Plus size={20} color="#648564" />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Weight Input Modal */}
      <Modal
        visible={showWeightModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowWeightModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowWeightModal(false)}
        >
          <View
            style={styles.weightModalContainer}
            onStartShouldSetResponder={() => true}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <Text style={styles.weightModalTitle}>Modifier le poids</Text>

            <TextInput
              style={styles.weightModalInput}
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="numeric"
              autoFocus
              selectTextOnFocus
            />

            <View style={styles.weightModalButtons}>
              <TouchableOpacity
                style={[styles.weightModalButton, styles.weightModalCancelButton]}
                onPress={() => setShowWeightModal(false)}
              >
                <Text style={[styles.weightModalButtonText, styles.weightModalCancelText]}>
                  Annuler
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.weightModalButton, styles.weightModalConfirmButton]}
                onPress={handleWeightConfirm}
              >
                <Text style={[styles.weightModalButtonText, styles.weightModalConfirmText]}>
                  Confirmer
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Technique Selection Modal */}
      <Modal
        visible={showTechniqueModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowTechniqueModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choisir une technique</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowTechniqueModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.techniqueList}>
              {trainingTechniques.map((technique) => (
                <TouchableOpacity
                  key={technique.id}
                  style={styles.techniqueItem}
                  onPress={() => handleTechniqueSelection(technique.type)}
                >
                  <View style={[styles.techniqueBadge, { backgroundColor: technique.color }]}>
                    <Zap size={16} color="#fff" />
                  </View>
                  <View style={styles.techniqueItemContent}>
                    <Text style={styles.techniqueItemName}>{technique.name}</Text>
                    <Text style={styles.techniqueItemDescription}>{technique.description}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Technique Configuration Modal */}
      {selectedExerciseForTechnique && (
        <TechniqueConfigModal
          visible={showTechniqueConfigModal}
          techniqueType={configTechniqueType}
          currentParams={exercises.find(ex => ex.id === selectedExerciseForTechnique)?.techniqueParams}
          currentExercise={exercises.find(ex => ex.id === selectedExerciseForTechnique)!}
          onSave={handleTechniqueConfigSave}
          onClose={() => setShowTechniqueConfigModal(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Ibrand',
    fontSize: 20,
    color: '#333',
  },
  placeholderView: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  formSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginVertical: 10,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontFamily: 'Ibrand',
    fontSize: 18,
    color: '#333',
    marginBottom: 15,
  },
  inputContainer: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 15,
    padding: 12,
  },
  input: {
    fontSize: 16,
    color: '#333',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  restBetweenExercisesContainer: {
    marginBottom: 15,
  },
  restBetweenExercisesLabel: {
    fontSize: 16,
    color: '#333',
    marginBottom: 10,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
  },
  categoriesContainer: {
    paddingVertical: 5,
  },
  categoryButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginRight: 10,
  },
  categoryButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  exerciseCount: {
    fontSize: 14,
    color: '#666',
  },
  exerciseCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  removeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exerciseControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  controlGroup: {
    width: '48%',
    marginBottom: 15,
  },
  controlLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
  },
  counterButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterButtonText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '600',
  },
  counterValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
    minWidth: 30,
    textAlign: 'center',
  },
  weightButton: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  weightButtonText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
  addExerciseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 15,
  },
  addExerciseButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#fff',
    marginLeft: 8,
  },
  saveButton: {
    backgroundColor: '#5AC8FA',
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontFamily: 'Ibrand',
    fontSize: 20,
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  modalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
    height: 50,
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
  muscleGroupItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  muscleGroupName: {
    fontSize: 16,
    color: '#333',
  },
  exerciseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  exerciseItemName: {
    fontSize: 16,
    color: '#333',
  },
  weightModalContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    margin: 20,
  },
  weightModalTitle: {
    fontFamily: 'Ibrand',
    fontSize: 18,
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  weightModalInput: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  weightModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weightModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  weightModalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  weightModalCancelButton: {
    backgroundColor: '#f0f0f0',
    marginRight: 10,
  },
  weightModalCancelText: {
    color: '#333',
  },
  weightModalConfirmButton: {
    backgroundColor: '#648564',
  },
  weightModalConfirmText: {
    color: '#fff',
  },
  techniqueSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
  },
  techniqueSelectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  techniqueSelectorLabel: {
    fontSize: 14,
    color: '#666',
  },
  techniqueSelectorValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  techniqueList: {
    flex: 1,
  },
  techniqueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  techniqueBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  techniqueItemContent: {
    flex: 1,
  },
  techniqueItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  techniqueItemDescription: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  linkedExercisesContainer: {
    backgroundColor: '#FFF9E6',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
  },
  linkedExercisesTitle: {
    fontFamily: 'Ibrand',
    fontSize: 13,
    color: '#FF9500',
    marginBottom: 8,
  },
  linkedExerciseItem: {
    paddingVertical: 4,
  },
  linkedExerciseText: {
    fontSize: 14,
    color: '#333',
  },
});