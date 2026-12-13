import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Modal, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Plus, Minus, Check, X, ChevronRight, Info } from 'lucide-react-native';
import { router } from 'expo-router';
import { Exercise } from '../../components/WorkoutStorage';
import { exercisesList, ExerciseData } from '../../components/ExerciseData';
import { 
  trainingTechniques, 
  TrainingTechnique,
  createExerciseGroup,
  ExerciseGroup
} from '../../components/TrainingTechniques';

/** Identifiant local temporaire (avant enregistrement en base). */
const newLocalId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function CreateTechniqueScreen() {
  // États pour la technique
  const [selectedTechniqueId, setSelectedTechniqueId] = useState<string>('');
  const [selectedTechnique, setSelectedTechnique] = useState<TrainingTechnique | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [sets, setSets] = useState<number>(3);
  const [restBetweenExercises, setRestBetweenExercises] = useState<number>(0);
  const [restAfterGroup, setRestAfterGroup] = useState<number>(60);
  const [groupName, setGroupName] = useState<string>('');
  
  // États pour les modals
  const [showTechniqueModal, setShowTechniqueModal] = useState<boolean>(false);
  const [showExerciseModal, setShowExerciseModal] = useState<boolean>(false);
  const [showExerciseListModal, setShowExerciseListModal] = useState<boolean>(false);
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Groupes musculaires
  const muscleGroups = [
    { id: 'pectoraux', name: 'Pectoraux' },
    { id: 'dos', name: 'Dos' },
    { id: 'epaules', name: 'Épaules' },
    { id: 'bras', name: 'Bras' },
    { id: 'jambes', name: 'Jambes' },
    { id: 'abdominaux', name: 'Abdominaux' },
  ];
  
  // Mettre à jour les valeurs par défaut lorsqu'une technique est sélectionnée
  useEffect(() => {
    if (selectedTechniqueId) {
      const technique = trainingTechniques.find(t => t.id === selectedTechniqueId);
      if (technique) {
        // Synchronisation volontaire avec la sélection (valeurs par défaut de la technique).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedTechnique(technique);
        setSets(technique.defaultSets);
        setRestBetweenExercises(technique.restBetweenExercises);
        setRestAfterGroup(technique.restBetweenSets);
      }
    }
  }, [selectedTechniqueId]);
  
  // Vérifier si la technique est valide
  const isTechniqueValid = (): boolean => {
    if (!selectedTechnique) return false;
    
    // Vérifier le nombre d'exercices requis
    if (exercises.length < selectedTechnique.minExercises) {
      Alert.alert(
        'Exercices insuffisants',
        `Cette technique nécessite au moins ${selectedTechnique.minExercises} exercice(s).`
      );
      return false;
    }
    
    // Vérifier le nombre maximum d'exercices
    if (selectedTechnique.maxExercises !== null && exercises.length > selectedTechnique.maxExercises) {
      Alert.alert(
        'Trop d\'exercices',
        `Cette technique accepte au maximum ${selectedTechnique.maxExercises} exercice(s).`
      );
      return false;
    }
    
    return true;
  };
  
  // Créer un groupe d'exercices
  const createGroup = (): ExerciseGroup | null => {
    if (!isTechniqueValid()) return null;
    
    return createExerciseGroup(
      selectedTechnique!.type,
      exercises,
      sets,
      restBetweenExercises,
      restAfterGroup
    );
  };
  
  // Sauvegarder le groupe et retourner à l'écran précédent
  const saveGroup = () => {
    const group = createGroup();
    if (!group) return;
    
    // Retourner à l'écran précédent avec les données du groupe
    router.navigate({
      pathname: "/workout/create",
      params: {
        techniqueGroup: JSON.stringify({
          ...group,
          name: groupName || selectedTechnique?.name
        })
      }
    });
  };
  
  // Ajouter un exercice
  const addExercise = (exerciseData: ExerciseData) => {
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
  
  // Supprimer un exercice
  const removeExercise = (id: string) => {
     setExercises(exercises.filter(exercise => exercise.id !== id));
  };
  
  // Obtenir les exercices pour le groupe musculaire sélectionné
  const getExercisesForSelectedMuscle = () => {
    if (!selectedMuscleGroup) return [];
    return exercisesList.filter(exercise => exercise.category === selectedMuscleGroup);
  };
  
  // Filtrer les exercices pour le modal
  const getFilteredExercises = () => {
    const exercises = getExercisesForSelectedMuscle();
    
    if (!searchQuery.trim()) {
      return exercises;
    }
    
    return exercises.filter(exercise => 
      exercise.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exercise.primaryMuscles.some(muscle => 
        muscle.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  };
  
  // Sélectionner un groupe musculaire et afficher les exercices
  const selectMuscleGroup = (groupId: string) => {
    setSelectedMuscleGroup(groupId);
    setShowExerciseModal(false);
    setShowExerciseListModal(true);
    setSearchQuery('');
  };
  
  // Rendu d'un élément de la liste d'exercices dans le modal
  const renderExerciseItem = ({ item }: { item: ExerciseData }) => (
    <TouchableOpacity 
      style={styles.exerciseModalItem}
      onPress={() => {
        addExercise(item);
        setShowExerciseListModal(false);
      }}
    >
      <View style={styles.exerciseModalItemContent}>
        <Text style={styles.exerciseModalItemName}>{item.name}</Text>
        <Text style={styles.exerciseModalItemCategory}>
          {item.primaryMuscles.join(', ')}
        </Text>
      </View>
      <Plus size={20} color="#648564" />
    </TouchableOpacity>
  );
  
  // Rendu d'un groupe musculaire dans le modal
  const renderMuscleGroupItem = ({ item }: { item: typeof muscleGroups[0] }) => (
    <TouchableOpacity 
      style={styles.muscleGroupItem}
      onPress={() => selectMuscleGroup(item.id)}
    >
      <View style={styles.muscleGroupItemContent}>
        <Text style={styles.muscleGroupItemName}>{item.name}</Text>
      </View>
      <ChevronRight size={20} color="#8E8E93" />
    </TouchableOpacity>
  );
  
  // Rendu d'une technique dans le modal
  const renderTechniqueItem = ({ item }: { item: TrainingTechnique }) => (
    <TouchableOpacity 
      style={[
        styles.techniqueItem,
        selectedTechniqueId === item.id && styles.techniqueItemSelected
      ]}
      onPress={() => {
        setSelectedTechniqueId(item.id);
        setShowTechniqueModal(false);
      }}
    >
      <View style={styles.techniqueItemContent}>
        <Text style={styles.techniqueItemName}>{item.name}</Text>
        <Text style={styles.techniqueItemDescription}>{item.description}</Text>
      </View>
      {selectedTechniqueId === item.id && (
        <Check size={20} color="#648564" />
      )}
    </TouchableOpacity>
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
        <Text style={styles.title}>Créer une technique</Text>
        <View style={styles.placeholderView} />
      </View>
      
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Sélection de la technique */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Type de technique</Text>
          
          <TouchableOpacity 
            style={styles.techniqueSelector}
            onPress={() => setShowTechniqueModal(true)}
          >
            {selectedTechnique ? (
              <View style={styles.selectedTechniqueContainer}>
                <Text style={styles.selectedTechniqueName}>{selectedTechnique.name}</Text>
                <Text style={styles.selectedTechniqueDescription}>{selectedTechnique.description}</Text>
              </View>
            ) : (
              <Text style={styles.techniquePlaceholder}>Sélectionner une technique</Text>
            )}
            <ChevronRight size={20} color="#8E8E93" />
          </TouchableOpacity>
          
          {selectedTechnique && (
            <View style={styles.techniqueInfoContainer}>
              <Info size={16} color="#648564" />
              <Text style={styles.techniqueInfoText}>
                Cette technique nécessite {selectedTechnique.minExercises} 
                {selectedTechnique.maxExercises !== null ? ` à ${selectedTechnique.maxExercises}` : '+'} exercice(s)
              </Text>
            </View>
          )}
        </View>
        
        {/* Nom du groupe (optionnel) */}
        {selectedTechnique && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Nom du groupe (optionnel)</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder={`${selectedTechnique.name} personnalisé`}
                placeholderTextColor="#AAAAAA"
                value={groupName}
                onChangeText={setGroupName}
              />
            </View>
          </View>
        )}
        
        {/* Paramètres de la technique */}
        {selectedTechnique && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Paramètres</Text>
            
            <View style={styles.parameterContainer}>
              <Text style={styles.parameterLabel}>Nombre de séries</Text>
              <View style={styles.counterContainer}>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setSets(Math.max(1, sets - 1))}
                  disabled={!selectedTechnique.canAdjustSets}
                >
                  <Minus size={16} color={selectedTechnique.canAdjustSets ? "#333" : "#ccc"} />
                </TouchableOpacity>
                <Text style={styles.counterValue}>{sets}</Text>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setSets(sets + 1)}
                  disabled={!selectedTechnique.canAdjustSets}
                >
                  <Plus size={16} color={selectedTechnique.canAdjustSets ? "#333" : "#ccc"} />
                </TouchableOpacity>
              </View>
            </View>
            
            <View style={styles.parameterContainer}>
              <Text style={styles.parameterLabel}>Repos entre exercices (sec)</Text>
              <View style={styles.counterContainer}>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setRestBetweenExercises(Math.max(0, restBetweenExercises - 5))}
                  disabled={!selectedTechnique.canAdjustRest}
                >
                  <Minus size={16} color={selectedTechnique.canAdjustRest ? "#333" : "#ccc"} />
                </TouchableOpacity>
                <Text style={styles.counterValue}>{restBetweenExercises}</Text>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setRestBetweenExercises(restBetweenExercises + 5)}
                  disabled={!selectedTechnique.canAdjustRest}
                >
                  <Plus size={16} color={selectedTechnique.canAdjustRest ? "#333" : "#ccc"} />
                </TouchableOpacity>
              </View>
            </View>
            
            <View style={styles.parameterContainer}>
              <Text style={styles.parameterLabel}>Repos après groupe (sec)</Text>
              <View style={styles.counterContainer}>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setRestAfterGroup(Math.max(0, restAfterGroup - 5))}
                  disabled={!selectedTechnique.canAdjustRest}
                >
                  <Minus size={16} color={selectedTechnique.canAdjustRest ? "#333" : "#ccc"} />
                </TouchableOpacity>
                <Text style={styles.counterValue}>{restAfterGroup}</Text>
                <TouchableOpacity 
                  style={styles.counterButton}
                  onPress={() => setRestAfterGroup(restAfterGroup + 5)}
                  disabled={!selectedTechnique.canAdjustRest}
                >
                  <Plus size={16} color={selectedTechnique.canAdjustRest ? "#333" : "#ccc"} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        
        {/* Liste des exercices */}
        {selectedTechnique && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Exercices</Text>
              <Text style={styles.exerciseCount}>
                {exercises.length}/{selectedTechnique.maxExercises || '∞'}
              </Text>
            </View>
            
            {exercises.map((exercise, index) => (
              <View key={exercise.id} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <Text style={styles.exerciseIndex}>{index + 1}</Text>
                  <Text style={styles.exerciseName}>{exercise.name}</Text>
                  <TouchableOpacity 
                    style={styles.removeButton}
                    onPress={() => removeExercise(exercise.id)}
                  >
                    <X size={18} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            
            {(!selectedTechnique.maxExercises || exercises.length < selectedTechnique.maxExercises) && (
              <TouchableOpacity 
                style={styles.addExerciseButton}
                onPress={() => setShowExerciseModal(true)}
              >
                <Plus size={20} color="#fff" />
                <Text style={styles.addExerciseButtonText}>Ajouter un exercice</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        
        {/* Bouton de sauvegarde */}
        {selectedTechnique && (
          <TouchableOpacity 
            style={[
              styles.saveButton,
              (!selectedTechnique || exercises.length < selectedTechnique.minExercises) && styles.saveButtonDisabled
            ]}
            onPress={saveGroup}
            disabled={!selectedTechnique || exercises.length < selectedTechnique.minExercises}
          >
            <Text style={styles.saveButtonText}>Ajouter à la séance</Text>
          </TouchableOpacity>
        )}
        
        <View style={styles.bottomPadding} />
      </ScrollView>
      
      {/* Modal pour sélectionner une technique */}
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
            
            <FlatList
              data={trainingTechniques}
              renderItem={renderTechniqueItem}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalList}
            />
          </View>
        </View>
      </Modal>
      
      {/* Modal pour sélectionner un groupe musculaire */}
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
              renderItem={renderMuscleGroupItem}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalList}
            />
          </View>
        </View>
      </Modal>
      
      {/* Modal pour afficher les exercices d'un groupe musculaire */}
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
                {muscleGroups.find(g => g.id === selectedMuscleGroup)?.name || 'Exercices'}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowExerciseListModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.searchContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher un exercice"
                placeholderTextColor="#AAAAAA"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
              />
            </View>
            
            <FlatList
              data={getFilteredExercises()}
              renderItem={renderExerciseItem}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalList}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>
                    Aucun exercice trouvé
                  </Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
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
    height: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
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
  techniqueSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 15,
  },
  techniquePlaceholder: {
    fontSize: 16,
    color: '#AAAAAA',
  },
  selectedTechniqueContainer: {
    flex: 1,
  },
  selectedTechniqueName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  selectedTechniqueDescription: {
    fontSize: 14,
    color: '#666',
  },
  techniqueInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  techniqueInfoText: {
    flex: 1,
    fontSize: 14,
    color: '#648564',
    marginLeft: 10,
  },
  inputContainer: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
  },
  input: {
    fontSize: 16,
    color: '#333',
  },
  parameterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  parameterLabel: {
    fontSize: 16,
    color: '#333',
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  counterButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginHorizontal: 15,
    minWidth: 25,
    textAlign: 'center',
  },
  exerciseCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 10,
    padding: 12,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#648564',
    color: '#fff',
    textAlign: 'center',
    lineHeight: 24,
    marginRight: 10,
    fontSize: 14,
    fontWeight: 'bold',
  },
  exerciseName: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  removeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addExerciseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 10,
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
    marginHorizontal: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  saveButtonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  bottomPadding: {
    height: 40,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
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
  modalList: {
    paddingBottom: 20,
  },
  techniqueItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  techniqueItemSelected: {
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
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
    fontSize: 14,
    color: '#666',
  },
  muscleGroupItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  muscleGroupItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  muscleGroupItemName: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
  },
  searchContainer: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20,
    height: 50,
    justifyContent: 'center',
  },
  searchInput: {
    fontSize: 16,
    color: '#333',
  },
  exerciseModalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  exerciseModalItemContent: {
    flex: 1,
  },
  exerciseModalItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  exerciseModalItemCategory: {
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});