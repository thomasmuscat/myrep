import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Plus,
  Save,
  X,
  Search,
  Check,
  Zap,
  Settings,
  ChevronRight,
} from 'lucide-react-native';
import { saveWorkout, Exercise } from '../../components/WorkoutStorage';
import {
  exercisesList,
  ExerciseData,
  exerciseCategories,
} from '../../components/ExerciseData';
import {
  trainingTechniques,
  TechniqueType,
  TrainingTechnique,
  getTechniqueByType,
} from '../../components/TrainingTechniques';

export default function CreateWorkoutScreen() {
  const [workoutName, setWorkoutName] = useState('');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [workoutCategory, setWorkoutCategory] = useState('force');
  const [selectedExercises, setSelectedExercises] = useState<Exercise[]>([]);
  const [restBetweenExercises, setRestBetweenExercises] = useState('60');

  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [showTechniqueModal, setShowTechniqueModal] = useState(false);
  const [showTechniqueParamsModal, setShowTechniqueParamsModal] = useState(false);
  const [selectedExerciseIndex, setSelectedExerciseIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const addExercise = (exerciseData: ExerciseData) => {
    const newExercise: Exercise = {
      id: exerciseData.id,
      name: exerciseData.name,
      sets: 3,
      reps: 10,
      weight: 0,
      restTime: 90,
      imageUrl: exerciseData.imageUrl,
      techniqueType: TechniqueType.STANDARD,
      groupId: Date.now().toString() + Math.random().toString(),
    };
    setSelectedExercises([...selectedExercises, newExercise]);
    setShowExerciseModal(false);
  };

  const removeExercise = (index: number) => {
    const updated = selectedExercises.filter((_, i) => i !== index);
    setSelectedExercises(updated);
  };

  const updateExercise = (index: number, field: keyof Exercise, value: any) => {
    const updated = [...selectedExercises];
    updated[index] = { ...updated[index], [field]: value };
    setSelectedExercises(updated);
  };

  const selectTechnique = (technique: TechniqueType) => {
    if (selectedExerciseIndex !== null) {
      updateExercise(selectedExerciseIndex, 'techniqueType', technique);

      const techniqueInfo = getTechniqueByType(technique);
      if (techniqueInfo) {
        updateExercise(selectedExerciseIndex, 'sets', techniqueInfo.defaultSets);
        updateExercise(selectedExerciseIndex, 'reps', techniqueInfo.defaultReps);
        updateExercise(selectedExerciseIndex, 'restTime', techniqueInfo.restBetweenSets);

        const defaultParams: any = {};

        switch (technique) {
          case TechniqueType.DROPSET:
            defaultParams.drops = 3;
            defaultParams.weightReduction = 20;
            break;
          case TechniqueType.RESTPAUSE:
            defaultParams.miniSets = 3;
            defaultParams.pauseDuration = 15;
            break;
          case TechniqueType.TABATA:
            defaultParams.workDuration = 20;
            defaultParams.restDuration = 10;
            break;
          case TechniqueType.EMOM:
            defaultParams.targetTime = 60;
            break;
          case TechniqueType.AMRAP:
            defaultParams.targetTime = 60;
            break;
        }

        updateExercise(selectedExerciseIndex, 'techniqueParams', defaultParams);
      }
    }
    setShowTechniqueModal(false);
  };

  const saveWorkoutHandler = async () => {
    if (!workoutName.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer un nom pour la séance');
      return;
    }

    if (selectedExercises.length === 0) {
      Alert.alert('Erreur', 'Veuillez ajouter au moins un exercice');
      return;
    }

    try {
      const estimatedDuration = Math.ceil(
        selectedExercises.reduce((total, ex) => {
          const repTime = ex.reps * 3;
          const setTime = ex.sets * (repTime + ex.restTime);
          return total + setTime;
        }, 0) / 60
      );

      await saveWorkout({
        name: workoutName,
        description: workoutDescription,
        duration: estimatedDuration,
        category: workoutCategory,
        exercises: selectedExercises,
        isPublic: false,
        restTimeBetweenExercises: parseInt(restBetweenExercises),
      });

      Alert.alert('Succès', 'Séance créée avec succès', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de sauvegarder la séance');
    }
  };

  const filteredExercises = exercisesList.filter((exercise) => {
    const matchesSearch = exercise.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory
      ? exercise.category === selectedCategory
      : true;
    return matchesSearch && matchesCategory;
  });

  const getTechniqueColor = (type: TechniqueType) => {
    const technique = getTechniqueByType(type);
    return technique?.color || '#648564';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#648564" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Créer une séance</Text>
        <TouchableOpacity onPress={saveWorkoutHandler} style={styles.saveButton}>
          <Save size={24} color="#648564" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informations générales</Text>

          <TextInput
            style={styles.input}
            placeholder="Nom de la séance"
            value={workoutName}
            onChangeText={setWorkoutName}
            placeholderTextColor="#999"
          />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Description (optionnelle)"
            value={workoutDescription}
            onChangeText={setWorkoutDescription}
            multiline
            numberOfLines={3}
            placeholderTextColor="#999"
          />

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Catégorie</Text>
            <View style={styles.categoryContainer}>
              {exerciseCategories.slice(0, 6).map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    workoutCategory === cat.id && styles.categoryChipActive,
                  ]}
                  onPress={() => setWorkoutCategory(cat.id)}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      workoutCategory === cat.id && styles.categoryChipTextActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Repos entre exercices (secondes)</Text>
            <TextInput
              style={styles.smallInput}
              value={restBetweenExercises}
              onChangeText={setRestBetweenExercises}
              keyboardType="number-pad"
              placeholderTextColor="#999"
            />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Exercices</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowExerciseModal(true)}
            >
              <Plus size={20} color="#fff" />
              <Text style={styles.addButtonText}>Ajouter</Text>
            </TouchableOpacity>
          </View>

          {selectedExercises.map((exercise, index) => (
            <View key={index} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                <TouchableOpacity onPress={() => removeExercise(index)}>
                  <X size={20} color="#FF3B30" />
                </TouchableOpacity>
              </View>

              <View style={styles.techniqueRow}>
                <Zap size={16} color={getTechniqueColor(exercise.techniqueType || TechniqueType.STANDARD)} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.techniqueLabel}>Technique d'intensification</Text>
                  <Text style={[styles.techniqueText, { color: getTechniqueColor(exercise.techniqueType || TechniqueType.STANDARD) }]}>
                    {getTechniqueByType(exercise.techniqueType || TechniqueType.STANDARD)?.name}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.changeTechniqueButton}
                  onPress={() => {
                    setSelectedExerciseIndex(index);
                    setShowTechniqueModal(true);
                  }}
                >
                  <Text style={styles.changeTechniqueText}>Changer</Text>
                  <ChevronRight size={14} color="#648564" />
                </TouchableOpacity>
              </View>

              <View style={styles.paramsRow}>
                <View style={styles.paramItem}>
                  <Text style={styles.paramLabel}>Séries</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={exercise.sets.toString()}
                    onChangeText={(val) =>
                      updateExercise(index, 'sets', parseInt(val) || 0)
                    }
                    keyboardType="number-pad"
                  />
                </View>

                <View style={styles.paramItem}>
                  <Text style={styles.paramLabel}>Répétitions</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={exercise.reps.toString()}
                    onChangeText={(val) =>
                      updateExercise(index, 'reps', parseInt(val) || 0)
                    }
                    keyboardType="number-pad"
                  />
                </View>

                <View style={styles.paramItem}>
                  <Text style={styles.paramLabel}>Poids (kg)</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={exercise.weight.toString()}
                    onChangeText={(val) =>
                      updateExercise(index, 'weight', parseFloat(val) || 0)
                    }
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={styles.paramItem}>
                  <Text style={styles.paramLabel}>Repos (s)</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={exercise.restTime.toString()}
                    onChangeText={(val) =>
                      updateExercise(index, 'restTime', parseInt(val) || 0)
                    }
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              {exercise.techniqueParams && Object.keys(exercise.techniqueParams).length > 0 && (
                <View style={styles.techniqueParamsInfo}>
                  <Settings size={14} color="#666" />
                  <Text style={styles.techniqueParamsText}>
                    Paramètres de technique configurés
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedExerciseIndex(index);
                      setShowTechniqueParamsModal(true);
                    }}
                  >
                    <Text style={styles.editParamsText}>Modifier</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}

          {selectedExercises.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                Aucun exercice ajouté. Appuyez sur "Ajouter" pour commencer.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={showExerciseModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowExerciseModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sélectionner un exercice</Text>
              <TouchableOpacity onPress={() => setShowExerciseModal(false)}>
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <Search size={20} color="#999" />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher un exercice..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#999"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.categoryScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  !selectedCategory && styles.filterChipActive,
                ]}
                onPress={() => setSelectedCategory(null)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    !selectedCategory && styles.filterChipTextActive,
                  ]}
                >
                  Tous
                </Text>
              </TouchableOpacity>
              {exerciseCategories.slice(0, 6).map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.filterChip,
                    selectedCategory === cat.id && styles.filterChipActive,
                  ]}
                  onPress={() => setSelectedCategory(cat.id)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedCategory === cat.id && styles.filterChipTextActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.exerciseItem}
                  onPress={() => addExercise(item)}
                >
                  <Text style={styles.exerciseItemName}>{item.name}</Text>
                  <Text style={styles.exerciseItemMuscles}>
                    {item.primaryMuscles.join(', ')}
                  </Text>
                </TouchableOpacity>
              )}
              style={styles.exerciseList}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={showTechniqueModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTechniqueModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Technique d'intensification</Text>
              <TouchableOpacity onPress={() => setShowTechniqueModal(false)}>
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.techniqueList}>
              {trainingTechniques.map((technique) => (
                <TouchableOpacity
                  key={technique.id}
                  style={styles.techniqueItem}
                  onPress={() => selectTechnique(technique.type)}
                >
                  <View
                    style={[
                      styles.techniqueColorBar,
                      { backgroundColor: technique.color },
                    ]}
                  />
                  <View style={styles.techniqueItemContent}>
                    <Text style={styles.techniqueItemName}>{technique.name}</Text>
                    <Text style={styles.techniqueItemDescription}>
                      {technique.description}
                    </Text>
                  </View>
                  {selectedExerciseIndex !== null &&
                    selectedExercises[selectedExerciseIndex]?.techniqueType ===
                      technique.type && (
                      <Check size={20} color={technique.color} />
                    )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showTechniqueParamsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTechniqueParamsModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Paramètres de technique</Text>
              <TouchableOpacity
                onPress={() => setShowTechniqueParamsModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {selectedExerciseIndex !== null && (
              <ScrollView style={styles.paramsContent}>
                {selectedExercises[selectedExerciseIndex]?.techniqueType ===
                  TechniqueType.DROPSET && (
                  <>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Nombre de drops
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.drops?.toString() || '3'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            drops: parseInt(val) || 3,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Réduction du poids (%)
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.weightReduction?.toString() || '20'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            weightReduction: parseInt(val) || 20,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                  </>
                )}

                {selectedExercises[selectedExerciseIndex]?.techniqueType ===
                  TechniqueType.RESTPAUSE && (
                  <>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Nombre de mini-séries
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.miniSets?.toString() || '3'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            miniSets: parseInt(val) || 3,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Durée de pause (secondes)
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.pauseDuration?.toString() || '15'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            pauseDuration: parseInt(val) || 15,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                  </>
                )}

                {selectedExercises[selectedExerciseIndex]?.techniqueType ===
                  TechniqueType.TABATA && (
                  <>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Durée de travail (secondes)
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.workDuration?.toString() || '20'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            workDuration: parseInt(val) || 20,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramFieldLabel}>
                        Durée de repos (secondes)
                      </Text>
                      <TextInput
                        style={styles.paramFieldInput}
                        value={
                          selectedExercises[selectedExerciseIndex]?.techniqueParams?.restDuration?.toString() || '10'
                        }
                        onChangeText={(val) => {
                          const updated = { ...selectedExercises[selectedExerciseIndex] };
                          updated.techniqueParams = {
                            ...updated.techniqueParams,
                            restDuration: parseInt(val) || 10,
                          };
                          const newExercises = [...selectedExercises];
                          newExercises[selectedExerciseIndex] = updated;
                          setSelectedExercises(newExercises);
                        }}
                        keyboardType="number-pad"
                      />
                    </View>
                  </>
                )}

                {(selectedExercises[selectedExerciseIndex]?.techniqueType ===
                  TechniqueType.EMOM ||
                  selectedExercises[selectedExerciseIndex]?.techniqueType ===
                    TechniqueType.AMRAP) && (
                  <View style={styles.paramField}>
                    <Text style={styles.paramFieldLabel}>
                      Durée cible (secondes)
                    </Text>
                    <TextInput
                      style={styles.paramFieldInput}
                      value={
                        selectedExercises[selectedExerciseIndex]?.techniqueParams?.targetTime?.toString() || '60'
                      }
                      onChangeText={(val) => {
                        const updated = { ...selectedExercises[selectedExerciseIndex] };
                        updated.techniqueParams = {
                          ...updated.techniqueParams,
                          targetTime: parseInt(val) || 60,
                        };
                        const newExercises = [...selectedExercises];
                        newExercises[selectedExerciseIndex] = updated;
                        setSelectedExercises(newExercises);
                      }}
                      keyboardType="number-pad"
                    />
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  saveButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  section: {
    backgroundColor: '#fff',
    marginBottom: 12,
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    backgroundColor: '#FAFAFA',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#fff',
  },
  categoryChipActive: {
    backgroundColor: '#648564',
    borderColor: '#648564',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#666',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  smallInput: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
    width: 100,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#648564',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  exerciseCard: {
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  techniqueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
  },
  techniqueLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  techniqueText: {
    fontSize: 14,
    fontWeight: '500',
  },
  changeTechniqueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  changeTechniqueText: {
    fontSize: 12,
    color: '#648564',
    fontWeight: '500',
  },
  paramsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paramItem: {
    flex: 1,
  },
  paramLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  paramInput: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
    textAlign: 'center',
    backgroundColor: '#fff',
  },
  techniqueParamsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  techniqueParamsText: {
    fontSize: 12,
    color: '#666',
    flex: 1,
  },
  editParamsText: {
    fontSize: 12,
    color: '#648564',
    fontWeight: '500',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
  },
  categoryScroll: {
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    backgroundColor: '#fff',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#648564',
    borderColor: '#648564',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  exerciseList: {
    flex: 1,
  },
  exerciseItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  exerciseItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  exerciseItemMuscles: {
    fontSize: 14,
    color: '#666',
  },
  techniqueList: {
    flex: 1,
  },
  techniqueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  techniqueColorBar: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 12,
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
  },
  paramsContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  paramField: {
    marginBottom: 20,
  },
  paramFieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  paramFieldInput: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
  },
});
