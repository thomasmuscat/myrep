import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { X, Plus, Trash2 } from 'lucide-react-native';
import { TechniqueType } from './TrainingTechniques';
import { TechniqueParameters, Exercise } from './WorkoutStorage';
import { getExercisesByCategory } from './ExerciseData';

/** Identifiant local temporaire (avant enregistrement en base). */
const newLocalId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface TechniqueConfigModalProps {
  visible: boolean;
  techniqueType: TechniqueType;
  currentParams?: TechniqueParameters;
  currentExercise: Exercise;
  onSave: (params: TechniqueParameters, linkedExercises?: Exercise[]) => void;
  onClose: () => void;
}

export default function TechniqueConfigModal({
  visible,
  techniqueType,
  currentParams,
  currentExercise,
  onSave,
  onClose
}: TechniqueConfigModalProps) {
  const [params, setParams] = useState<TechniqueParameters>({});
  const [linkedExercises, setLinkedExercises] = useState<Exercise[]>([]);
  const [showExerciseSelector, setShowExerciseSelector] = useState(false);
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState('');


  useEffect(() => {
    if (currentParams) {
      // Synchronisation volontaire avec la sélection (valeurs par défaut de la technique).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setParams(currentParams);
    } else {
      setParams({});
    }
  }, [currentParams, techniqueType]);

  const muscleGroups = [
    { id: 'pectoraux', name: 'Pectoraux' },
    { id: 'dos', name: 'Dos' },
    { id: 'epaules', name: 'Épaules' },
    { id: 'bras', name: 'Bras' },
    { id: 'jambes', name: 'Jambes' },
    { id: 'abdominaux', name: 'Abdominaux' },
  ];

  const updateParam = (key: keyof TechniqueParameters, value: number) => {
    setParams({ ...params, [key]: value });
  };

  const addLinkedExercise = (exerciseData: any) => {
    const newExercise: Exercise = {
      id: newLocalId(),
      name: exerciseData.name,
      sets: currentExercise.sets,
      reps: currentExercise.reps,
      weight: 0,
      restTime: 0,
      imageUrl: exerciseData.imageUrl
    };
    setLinkedExercises([...linkedExercises, newExercise]);
    setShowExerciseSelector(false);
  };

  const removeLinkedExercise = (id: string) => {
    setLinkedExercises(linkedExercises.filter(ex => ex.id !== id));
  };

  const handleSave = () => {
    onSave(params, linkedExercises);
    onClose();
  };

  const renderStandardConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.infoText}>Configuration standard - aucun paramètre requis</Text>
    </View>
  );

  const renderSuperSetConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Super-set</Text>
      <Text style={styles.configDescription}>Enchaînez 2 exercices sans repos entre eux</Text>

      <View style={styles.linkedExercisesSection}>
        <Text style={styles.sectionLabel}>Exercice principal: {currentExercise.name}</Text>

        {linkedExercises.length > 0 && (
          <View style={styles.linkedExerciseItem}>
            <Text style={styles.linkedExerciseName}>{linkedExercises[0].name}</Text>
            <TouchableOpacity onPress={() => removeLinkedExercise(linkedExercises[0].id)}>
              <Trash2 size={20} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        )}

        {linkedExercises.length === 0 && (
          <TouchableOpacity
            style={styles.addExerciseButton}
            onPress={() => setShowExerciseSelector(true)}
          >
            <Plus size={20} color="#fff" />
            <Text style={styles.addExerciseButtonText}>Ajouter le 2ème exercice</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderTriSetConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Tri-set</Text>
      <Text style={styles.configDescription}>Enchaînez 3 exercices sans repos entre eux</Text>

      <View style={styles.linkedExercisesSection}>
        <Text style={styles.sectionLabel}>Exercice principal: {currentExercise.name}</Text>

        {linkedExercises.map((exercise, index) => (
          <View key={exercise.id} style={styles.linkedExerciseItem}>
            <Text style={styles.linkedExerciseName}>{index + 2}. {exercise.name}</Text>
            <TouchableOpacity onPress={() => removeLinkedExercise(exercise.id)}>
              <Trash2 size={20} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        ))}

        {linkedExercises.length < 2 && (
          <TouchableOpacity
            style={styles.addExerciseButton}
            onPress={() => setShowExerciseSelector(true)}
          >
            <Plus size={20} color="#fff" />
            <Text style={styles.addExerciseButtonText}>
              Ajouter {linkedExercises.length === 0 ? 'le 2ème' : 'le 3ème'} exercice
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderGiantSetConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Giant-set</Text>
      <Text style={styles.configDescription}>Enchaînez 4+ exercices sans repos entre eux</Text>

      <View style={styles.linkedExercisesSection}>
        <Text style={styles.sectionLabel}>Exercice principal: {currentExercise.name}</Text>

        {linkedExercises.map((exercise, index) => (
          <View key={exercise.id} style={styles.linkedExerciseItem}>
            <Text style={styles.linkedExerciseName}>{index + 2}. {exercise.name}</Text>
            <TouchableOpacity onPress={() => removeLinkedExercise(exercise.id)}>
              <Trash2 size={20} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        ))}

        {linkedExercises.length < 5 && (
          <TouchableOpacity
            style={styles.addExerciseButton}
            onPress={() => setShowExerciseSelector(true)}
          >
            <Plus size={20} color="#fff" />
            <Text style={styles.addExerciseButtonText}>Ajouter un exercice</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderDropSetConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Drop-set</Text>
      <Text style={styles.configDescription}>Réduisez le poids et continuez jusqu'à l'échec</Text>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Nombre de drops</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('drops', Math.max(1, (params.drops || 2) - 1))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.drops || 2}</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('drops', Math.min(5, (params.drops || 2) + 1))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Réduction de poids (%)</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('weightReduction', Math.max(10, (params.weightReduction || 20) - 5))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.weightReduction || 20}%</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('weightReduction', Math.min(50, (params.weightReduction || 20) + 5))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderRestPauseConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Rest-pause</Text>
      <Text style={styles.configDescription}>Pauses courtes entre mini-sets</Text>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Nombre de mini-sets</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('miniSets', Math.max(2, (params.miniSets || 3) - 1))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.miniSets || 3}</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('miniSets', Math.min(6, (params.miniSets || 3) + 1))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Pause (secondes)</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('pauseDuration', Math.max(10, (params.pauseDuration || 15) - 5))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.pauseDuration || 15}s</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('pauseDuration', Math.min(30, (params.pauseDuration || 15) + 5))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderCircuitConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Circuit</Text>
      <Text style={styles.configDescription}>Travail/repos en alternance</Text>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Travail (secondes)</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('workDuration', Math.max(20, (params.workDuration || 40) - 10))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.workDuration || 40}s</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('workDuration', Math.min(60, (params.workDuration || 40) + 10))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Repos (secondes)</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('restDuration', Math.max(10, (params.restDuration || 20) - 5))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.restDuration || 20}s</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('restDuration', Math.min(40, (params.restDuration || 20) + 5))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderTabataConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>Tabata</Text>
      <Text style={styles.configDescription}>20s travail / 10s repos (8 rounds)</Text>
      <Text style={styles.infoText}>Configuration fixe: 20s effort / 10s repos x 8 rounds</Text>
    </View>
  );

  const renderEMOMConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>EMOM</Text>
      <Text style={styles.configDescription}>Every Minute On the Minute</Text>
      <Text style={styles.infoText}>Effectuez les répétitions au début de chaque minute</Text>
    </View>
  );

  const renderAMRAPConfig = () => (
    <View style={styles.configSection}>
      <Text style={styles.configTitle}>AMRAP</Text>
      <Text style={styles.configDescription}>As Many Reps As Possible</Text>

      <View style={styles.paramRow}>
        <Text style={styles.paramLabel}>Durée (minutes)</Text>
        <View style={styles.counterContainer}>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('targetTime', Math.max(3, (params.targetTime || 5) - 1))}
          >
            <Text style={styles.counterButtonText}>-</Text>
          </TouchableOpacity>
          <Text style={styles.counterValue}>{params.targetTime || 5}min</Text>
          <TouchableOpacity
            style={styles.counterButton}
            onPress={() => updateParam('targetTime', Math.min(15, (params.targetTime || 5) + 1))}
          >
            <Text style={styles.counterButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderConfig = () => {
    switch (techniqueType) {
      case TechniqueType.STANDARD:
        return renderStandardConfig();
      case TechniqueType.SUPERSET:
        return renderSuperSetConfig();
      case TechniqueType.TRISET:
        return renderTriSetConfig();
      case TechniqueType.GIANTSET:
        return renderGiantSetConfig();
      case TechniqueType.DROPSET:
        return renderDropSetConfig();
      case TechniqueType.RESTPAUSE:
        return renderRestPauseConfig();
      case TechniqueType.CIRCUIT:
        return renderCircuitConfig();
      case TechniqueType.TABATA:
        return renderTabataConfig();
      case TechniqueType.EMOM:
        return renderEMOMConfig();
      case TechniqueType.AMRAP:
        return renderAMRAPConfig();
      default:
        return renderStandardConfig();
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent={true}
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configuration</Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.scrollView}>
              {renderConfig()}
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                <Text style={styles.saveButtonText}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {showExerciseSelector && (
        <Modal
          visible={showExerciseSelector}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowExerciseSelector(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Choisir un exercice</Text>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowExerciseSelector(false)}
                >
                  <X size={24} color="#333" />
                </TouchableOpacity>
              </View>

              {!selectedMuscleGroup ? (
                <ScrollView>
                  {muscleGroups.map((group) => (
                    <TouchableOpacity
                      key={group.id}
                      style={styles.muscleGroupItem}
                      onPress={() => setSelectedMuscleGroup(group.id)}
                    >
                      <Text style={styles.muscleGroupName}>{group.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <ScrollView>
                  <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => setSelectedMuscleGroup('')}
                  >
                    <Text style={styles.backButtonText}>← Retour</Text>
                  </TouchableOpacity>
                  {getExercisesByCategory(selectedMuscleGroup).map((exercise) => (
                    <TouchableOpacity
                      key={exercise.id}
                      style={styles.exerciseItem}
                      onPress={() => addLinkedExercise(exercise)}
                    >
                      <Text style={styles.exerciseItemName}>{exercise.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '85%',
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  modalTitle: {
    fontFamily: 'Ibrand',
    fontSize: 20,
    color: '#333',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  configSection: {
    marginBottom: 20,
  },
  configTitle: {
    fontFamily: 'Ibrand',
    fontSize: 18,
    color: '#333',
    marginBottom: 8,
  },
  configDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    paddingVertical: 15,
  },
  paramRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
  },
  paramLabel: {
    fontSize: 16,
    color: '#333',
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  counterButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterButtonText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  counterValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
    minWidth: 50,
    textAlign: 'center',
  },
  linkedExercisesSection: {
    marginTop: 10,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  linkedExerciseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  linkedExerciseName: {
    fontSize: 15,
    color: '#333',
  },
  addExerciseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
  },
  addExerciseButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#fff',
    marginLeft: 8,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  saveButton: {
    backgroundColor: '#5AC8FA',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  muscleGroupItem: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  muscleGroupName: {
    fontSize: 16,
    color: '#333',
  },
  backButton: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    backgroundColor: '#f0f0f0',
    marginBottom: 10,
  },
  backButtonText: {
    fontSize: 16,
    color: '#333',
  },
  exerciseItem: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  exerciseItemName: {
    fontSize: 16,
    color: '#333',
  },
});
