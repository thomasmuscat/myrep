import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Dimensions, TextInput, Keyboard, Modal, ImageBackground, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Play, Pause, SkipForward, ChevronRight, Clock, Dumbbell, X, CreditCard as Edit, Check, Zap, ArrowRight, Plus, TrendingDown, Repeat, Sparkles } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, interpolateColor, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getWorkoutById, Workout, Exercise, recordWorkoutCompletion } from '../../components/WorkoutStorage';
import { TechniqueType, getTechniqueByType } from '../../components/TrainingTechniques';
import {
  getExerciseWithTechnique,
  getTotalSubExercises,
  shouldRestAfterSubExercise,
  getRestTimeForTechnique,
  getTechniqueInfoText
} from '../../components/TechniqueExecution';
import { openAICoachingService, SeriesFeedback } from '../../components/OpenAICoachingService';

function RepCounter({
  currentReps,
  totalReps,
  onComplete,
  repSpeed = 'normal',
  onNextSet,
  isManualMode,
  techniqueType,
  velocity = 0,
  power = 0,
  quality = 0,
  fatigue = 0
}: {
  currentReps: number,
  totalReps: number,
  onComplete: () => void,
  repSpeed?: 'slow' | 'normal' | 'fast',
  onNextSet: () => void,
  isManualMode: boolean,
  techniqueType?: TechniqueType,
  velocity?: number,
  power?: number,
  quality?: number,
  fatigue?: number
}) {
  const progress = useSharedValue(0);
  const circleProgress = useSharedValue(0);
  const [feedback, setFeedback] = useState('');

  const speedColors = {
    slow: '#4A90E2',
    normal: '#50C878',
    fast: '#FF6B6B'
  };

  const speedLabels = {
    slow: 'Lente',
    normal: 'Normale',
    fast: 'Rapide'
  };

  const getQualityColor = (quality: number) => {
    if (quality >= 70) return '#4CD964';
    if (quality >= 50) return '#FF9500';
    return '#FF3B30';
  };

  const getFeedbackMessage = () => {
    if (currentReps === totalReps) return 'Série terminée';
    if (quality >= 70) return 'Bonne rep';
    if (quality >= 50) return 'Continue comme ça';
    if (quality < 50 && quality > 0) return 'Repos plus long. Baisse le poids.';
    return 'En cours...';
  };

  useEffect(() => {
    if (totalReps > 0) {
      progress.value = withTiming(currentReps / totalReps, {
        duration: 300,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });

      circleProgress.value = withSpring(currentReps / totalReps, {
        damping: 15,
        stiffness: 100
      });

      if (currentReps === totalReps) {
        onComplete();
      }
    } else {
      progress.value = withTiming(0.5, {
        duration: 300,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
      circleProgress.value = withSpring(0.5);
    }

    setFeedback(getFeedbackMessage());
  }, [currentReps, totalReps, quality]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      width: `${progress.value * 100}%`,
      backgroundColor: interpolateColor(
        progress.value,
        [0, 0.5, 1],
        ['#FF9500', '#5AC8FA', '#4CD964']
      )
    };
  });

  const circleAnimatedStyle = useAnimatedStyle(() => {
    const circumference = 2 * Math.PI * 85;
    const strokeDashoffset = circumference - (circleProgress.value * circumference);

    return {
      strokeDashoffset,
    };
  });

  const technique = techniqueType ? getTechniqueByType(techniqueType) : null;

  return (
    <View style={styles.repCounterContainer}>
      <View style={styles.repCircleContainer}>
        <View style={styles.repCircleWrapper}>
          <View style={styles.repCircle}>
            <Text style={[styles.repCounterText, currentReps === totalReps ? styles.completedText : null]}>
              {currentReps}
            </Text>
            {currentReps === totalReps ? (
              <Text style={styles.completedLabel}>SÉRIE TERMINÉE</Text>
            ) : (
              <Text style={styles.repLabel}>REPS</Text>
            )}
          </View>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>VITESSE</Text>
          <Text style={styles.statValue}>{velocity.toFixed(2)}</Text>
          <Text style={styles.statUnit}>m/s</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>PUISSANCE</Text>
          <Text style={styles.statValue}>{power}</Text>
          <Text style={styles.statUnit}>W</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>QUALITÉ</Text>
          <Text style={[styles.statValue, { color: getQualityColor(quality) }]}>{quality}</Text>
          <Text style={styles.statUnit}>%</Text>
        </View>
      </View>

      <View style={styles.fatigueSection}>
        <View style={styles.fatigueHeader}>
          <Text style={styles.fatigueLabel}>FATIGUE</Text>
          <Text style={styles.fatiguePercentage}>{fatigue}%</Text>
        </View>
        <View style={styles.fatigueBarContainer}>
          <View style={[styles.fatigueBar, { width: `${fatigue}%` }]} />
        </View>
      </View>

      {feedback && (
        <View style={styles.feedbackContainer}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      )}

      {isManualMode && (
        <TouchableOpacity
          style={styles.nextSetButton}
          onPress={onNextSet}
        >
          <Text style={styles.nextSetButtonText}>Série suivante</Text>
          <ArrowRight size={16} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

function RestTimer({
  duration,
  onComplete,
  currentExercise,
  onWeightChange,
  onSkipRest,
  onExtraSet,
  techniqueInfo,
  aiFeedback
}: {
  duration: number,
  onComplete: () => void,
  currentExercise: Exercise,
  onWeightChange: (weight: number) => void,
  onSkipRest: () => void,
  onExtraSet: () => void,
  techniqueInfo?: string,
  aiFeedback?: {
    correction: string | null,
    adjustment: string | null,
    instruction: string
  }
}) {
  const [timeLeft, setTimeLeft] = useState(duration);
  const [weightInput, setWeightInput] = useState(currentExercise?.weight?.toString() || '0');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const progress = useSharedValue(1);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    progress.value = withTiming(timeLeft / duration, {
      duration: 1000,
      easing: Easing.linear,
    });
  }, [timeLeft]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      width: `${progress.value * 100}%`,
    };
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleWeightChange = () => {
    try {
      const newWeight = parseFloat(weightInput);
      if (!isNaN(newWeight) && newWeight >= 0) {
        onWeightChange(newWeight);
      }
    } catch (error) {
      console.error('Erreur lors du changement de poids:', error);
    } finally {
      setShowWeightModal(false);
    }
  };

  return (
    <View style={styles.restTimerContainer}>
      <Text style={styles.restTimerTitle}>Temps de repos</Text>
      {techniqueInfo && (
        <Text style={styles.restTechniqueInfo}>{techniqueInfo}</Text>
      )}
      <Text style={styles.restTimerText}>{formatTime(timeLeft)}</Text>
      <View style={styles.progressBarContainer}>
        <Animated.View style={[styles.progressBar, animatedStyle, { backgroundColor: '#FF9500' }]} />
      </View>

      {aiFeedback && (aiFeedback.correction || aiFeedback.adjustment || aiFeedback.instruction) && (
        <View style={styles.aiFeedbackCard}>
          <View style={styles.aiFeedbackHeader}>
            <Sparkles size={18} color="#648564" />
            <Text style={styles.aiFeedbackTitle}>Feedback IA</Text>
          </View>

          {aiFeedback.instruction && (
            <View style={styles.aiFeedbackSection}>
              <Text style={styles.aiFeedbackInstruction}>{aiFeedback.instruction}</Text>
            </View>
          )}

          {aiFeedback.correction && (
            <View style={styles.aiFeedbackSection}>
              <Text style={styles.aiFeedbackLabel}>⚠️ Correction technique</Text>
              <Text style={styles.aiFeedbackText}>{aiFeedback.correction}</Text>
            </View>
          )}

          {aiFeedback.adjustment && (
            <View style={styles.aiFeedbackSection}>
              <Text style={styles.aiFeedbackLabel}>💡 Ajustement suggéré</Text>
              <Text style={styles.aiFeedbackText}>{aiFeedback.adjustment}</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.weightAdjustContainer}>
        <Text style={styles.weightAdjustLabel}>Poids pour la prochaine série:</Text>

        <TouchableOpacity
          style={styles.weightDisplay}
          onPress={() => setShowWeightModal(true)}
        >
          <Text style={styles.weightValue}>{currentExercise.weight} kg</Text>
          <Edit size={16} color="#648564" style={styles.editIcon} />
        </TouchableOpacity>
      </View>

      <View style={styles.restActionButtons}>
        <TouchableOpacity
          style={styles.extraSetButton}
          onPress={onExtraSet}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.extraSetButtonText}>Série supplémentaire</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipRestButton}
          onPress={onSkipRest}
        >
          <ArrowRight size={18} color="#fff" />
          <Text style={styles.skipRestButtonText}>Passer</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.restTimerSubtext}>Préparez-vous pour le prochain exercice</Text>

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
                style={styles.weightModalCancelButton}
                onPress={() => setShowWeightModal(false)}
              >
                <Text style={styles.weightModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.weightModalConfirmButton}
                onPress={handleWeightChange}
              >
                <Text style={styles.weightModalConfirmText}>Confirmer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [currentSetIndex, setCurrentSetIndex] = useState(0);
  const [currentReps, setCurrentReps] = useState(0);
  const [isResting, setIsResting] = useState(false);
  const [isTransitioningExercise, setIsTransitioningExercise] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [workoutComplete, setWorkoutComplete] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [weightInput, setWeightInput] = useState('');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [repSpeed, setRepSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [lastRepTime, setLastRepTime] = useState<number | null>(null);
  const [isManualMode, setIsManualMode] = useState(false);

  const [currentDropIndex, setCurrentDropIndex] = useState(0);
  const [currentMiniSetIndex, setCurrentMiniSetIndex] = useState(0);
  const [initialWeight, setInitialWeight] = useState(0);
  const [currentSubExerciseIndex, setCurrentSubExerciseIndex] = useState(0);

  const [velocity, setVelocity] = useState(0.45);
  const [power, setPower] = useState(220);
  const [quality, setQuality] = useState(85);
  const [fatigue, setFatigue] = useState(0);
  const [currentFeedback, setCurrentFeedback] = useState<SeriesFeedback | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Mettre à jour vitesse et puissance en fonction de la progression
  useEffect(() => {
    if (!isResting && currentExercise) {
      // Calculer la fatigue accumulée (basée sur les répétitions effectuées)
      const totalRepsTarget = currentExercise.reps * currentExercise.sets;
      const totalRepsCompleted = (currentSetIndex * currentExercise.reps) + currentReps;
      const fatiguePercent = Math.min(100, (totalRepsCompleted / totalRepsTarget) * 100);

      // Vitesse diminue avec la fatigue (de 0.65 m/s à 0.30 m/s)
      const baseVelocity = 0.65 - (fatiguePercent / 100) * 0.35;
      const velocityVariation = (Math.random() - 0.5) * 0.08; // ±0.04 m/s
      const newVelocity = Math.max(0.25, Math.min(0.75, baseVelocity + velocityVariation));

      // Puissance diminue avec la fatigue (de 350W à 180W)
      const basePower = 350 - (fatiguePercent / 100) * 170;
      const powerVariation = (Math.random() - 0.5) * 40; // ±20W
      const newPower = Math.max(150, Math.min(400, Math.round(basePower + powerVariation)));

      setVelocity(newVelocity);
      setPower(newPower);
    }
  }, [currentReps, currentSetIndex, isResting, currentExercise]);

  useEffect(() => {
    const loadWorkout = async () => {
      if (!id) return;

      try {
        setLoading(true);
        const workoutData = await getWorkoutById(id as string);

        if (workoutData) {
          setWorkout(workoutData);

          const currentExercise = workoutData.exercises[0];
          if (currentExercise && (currentExercise.reps === 0 || currentExercise.sets === 0)) {
            setIsManualMode(true);
          } else {
            setIsManualMode(false);
          }

          if (currentExercise) {
            setInitialWeight(currentExercise.weight);
          }
        } else {
          Alert.alert('Erreur', 'Séance introuvable');
          router.back();
        }
      } catch (error) {
        console.error('Erreur lors du chargement de la séance:', error);
        Alert.alert('Erreur', 'Impossible de charger la séance');
        router.back();
      } finally {
        setLoading(false);
      }
    };

    loadWorkout();
  }, [id]);

  useEffect(() => {
    if (!loading && workout && !isPaused) {
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loading, workout, isPaused]);

  const formatElapsedTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const baseExercise = workout?.exercises[currentExerciseIndex];
  const currentTechnique = baseExercise?.techniqueType || TechniqueType.STANDARD;
  const exerciseWithTechnique = baseExercise ? getExerciseWithTechnique(baseExercise, currentSubExerciseIndex) : null;
  const currentExercise = exerciseWithTechnique?.exercise || baseExercise;

  useEffect(() => {
    if (currentExercise) {
      setIsManualMode(currentExercise.reps === 0 || currentExercise.sets === 0);
      setInitialWeight(currentExercise.weight);
      setCurrentDropIndex(0);
      setCurrentMiniSetIndex(0);
    }
  }, [currentExerciseIndex, currentExercise]);

  const simulateRepDetection = () => {
    if (isPaused || isResting || !currentExercise) return;

    const now = Date.now();

    if (lastRepTime !== null && currentReps > 0) {
      const timeDiff = now - lastRepTime;

      if (timeDiff < 1000) {
        setRepSpeed('fast');
      } else if (timeDiff > 2000) {
        setRepSpeed('slow');
      } else {
        setRepSpeed('normal');
      }
    }

    setLastRepTime(now);

    if (currentExercise.reps === 0) {
      setCurrentReps(prev => prev + 1);
    } else {
      setCurrentReps(prev => Math.min(prev + 1, currentExercise.reps));
    }

    const newVelocity = 0.3 + Math.random() * 0.3;
    setVelocity(newVelocity);

    const newPower = Math.floor(150 + Math.random() * 150);
    setPower(newPower);

    const progressRatio = currentExercise.reps > 0 ? (currentReps + 1) / currentExercise.reps : 0.5;
    const newQuality = Math.max(30, Math.floor(100 - (progressRatio * 50) + (Math.random() * 20 - 10)));
    setQuality(newQuality);

    const newFatigue = Math.min(100, Math.floor(progressRatio * 100 + (Math.random() * 10)));
    setFatigue(newFatigue);
  };

  const applyTechniqueWeightAdjustment = () => {
    if (!baseExercise) return;

    switch (currentTechnique) {
      case TechniqueType.DROPSET:
        const drops = baseExercise.techniqueParams?.drops || 3;
        const reduction = baseExercise.techniqueParams?.weightReduction || 20;

        if (currentDropIndex < drops - 1) {
          setCurrentDropIndex(prev => prev + 1);
          const newWeight = initialWeight * Math.pow(1 - reduction / 100, currentDropIndex + 1);
          updateExerciseWeight(Math.max(0, Math.round(newWeight * 10) / 10));
        }
        break;

      case TechniqueType.PYRAMID:
        const pyramidIncrease = 10;
        const newPyramidWeight = initialWeight * (1 + (currentSetIndex * pyramidIncrease) / 100);
        updateExerciseWeight(Math.round(newPyramidWeight * 10) / 10);
        break;

      case TechniqueType.REVERSE_PYRAMID:
        const reversePyramidDecrease = 10;
        const newReversePyramidWeight = initialWeight * (1 - (currentSetIndex * reversePyramidDecrease) / 100);
        updateExerciseWeight(Math.max(0, Math.round(newReversePyramidWeight * 10) / 10));
        break;
    }
  };

  const moveToNextSet = async () => {
    if (!workout || !currentExercise || !baseExercise) return;

    const seriesPerformance = {
      exercise_name: currentExercise.name,
      weight_kg: currentExercise.weight,
      reps: currentReps,
      set_number: currentSetIndex + 1,
      velocity,
      power,
      quality,
      fatigue_index: fatigue,
      rep_speed_avg: velocity,
      bounce_flag: quality < 50,
      sway_flag: quality < 60,
      cheat_flag: quality < 40,
    };

    openAICoachingService.getSeriesFeedback(seriesPerformance)
      .then(feedback => {
        setCurrentFeedback(feedback);

        if (feedback.next_weight_kg && baseExercise) {
          updateExerciseWeight(feedback.next_weight_kg);
        }
      })
      .catch(error => {
        console.error('Error getting AI feedback:', error);
      });

    setCurrentReps(0);
    setLastRepTime(null);
    setRepSpeed('normal');

    switch (currentTechnique) {
      case TechniqueType.SUPERSET:
      case TechniqueType.TRISET:
      case TechniqueType.GIANTSET:
        const totalSubEx = getTotalSubExercises(baseExercise);
        if (currentSubExerciseIndex < totalSubEx - 1) {
          setCurrentSubExerciseIndex(prev => prev + 1);
          setIsResting(false);
          setIsTransitioningExercise(false);
        } else if (currentSetIndex < baseExercise.sets - 1) {
          setCurrentSetIndex(prev => prev + 1);
          setCurrentSubExerciseIndex(0);
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else {
          moveToNextExercise();
        }
        break;

      case TechniqueType.DROPSET:
        const drops = baseExercise.techniqueParams?.drops || 3;

        if (currentDropIndex < drops - 1) {
          applyTechniqueWeightAdjustment();
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else if (currentSetIndex < baseExercise.sets - 1) {
          setCurrentSetIndex(prev => prev + 1);
          setCurrentDropIndex(0);
          updateExerciseWeight(initialWeight);
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else {
          moveToNextExercise();
        }
        break;

      case TechniqueType.RESTPAUSE:
        const miniSets = baseExercise.techniqueParams?.miniSets || 3;

        if (currentMiniSetIndex < miniSets - 1) {
          setCurrentMiniSetIndex(prev => prev + 1);
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else if (currentSetIndex < baseExercise.sets - 1) {
          setCurrentSetIndex(prev => prev + 1);
          setCurrentMiniSetIndex(0);
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else {
          moveToNextExercise();
        }
        break;

      case TechniqueType.PYRAMID:
      case TechniqueType.REVERSE_PYRAMID:
        if (currentSetIndex < baseExercise.sets - 1) {
          setCurrentSetIndex(prev => prev + 1);
          applyTechniqueWeightAdjustment();
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else {
          moveToNextExercise();
        }
        break;

      default:
        if (baseExercise.sets === 0) {
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else if (currentSetIndex < baseExercise.sets - 1) {
          setCurrentSetIndex(prev => prev + 1);
          setIsResting(true);
          setIsTransitioningExercise(false);
        } else {
          moveToNextExercise();
        }
        break;
    }
  };

  const moveToNextExercise = () => {
    if (!workout) return;

    if (currentExerciseIndex < workout.exercises.length - 1) {
      setCurrentExerciseIndex(prev => prev + 1);
      setCurrentSetIndex(0);
      setCurrentDropIndex(0);
      setCurrentMiniSetIndex(0);
      setCurrentSubExerciseIndex(0);
      setIsResting(true);
      setIsTransitioningExercise(true);
    } else {
      setWorkoutComplete(true);
    }
  };

  const manualMoveToNextSet = () => {
    if (!workout || !currentExercise) return;

    setCurrentReps(0);
    setLastRepTime(null);
    setRepSpeed('normal');

    setCurrentSetIndex(prev => prev + 1);
    setIsResting(true);
    setIsTransitioningExercise(false);
  };

  const manualMoveToNextExercise = () => {
    if (!workout) return;

    if (currentExerciseIndex < workout.exercises.length - 1) {
      setCurrentExerciseIndex(prev => prev + 1);
      setCurrentSetIndex(0);
      setCurrentReps(0);
      setLastRepTime(null);
      setRepSpeed('normal');
      setIsResting(false);
      setIsTransitioningExercise(false);
    } else {
      setWorkoutComplete(true);
    }
  };

  const completeRest = () => {
    setIsResting(false);
    setIsTransitioningExercise(false);
    setCurrentFeedback(null);
  };

  const togglePause = () => {
    setIsPaused(prev => !prev);
  };

  const skipToNextExercise = () => {
    if (!workout) return;

    if (currentExerciseIndex < workout.exercises.length - 1) {
      setCurrentExerciseIndex(prev => prev + 1);
      setCurrentSetIndex(0);
      setCurrentReps(0);
      setLastRepTime(null);
      setRepSpeed('normal');
      setIsResting(false);
      setIsTransitioningExercise(false);
    } else {
      setWorkoutComplete(true);
    }
  };

  const updateExerciseWeight = (weight: number) => {
    try {
      if (!workout || !currentExercise) {
        console.warn('updateExerciseWeight: workout ou currentExercise est null');
        return;
      }

      if (typeof weight !== 'number' || isNaN(weight) || weight < 0) {
        console.warn('updateExerciseWeight: poids invalide', weight);
        return;
      }

      const updatedExercises = [...workout.exercises];

      updatedExercises[currentExerciseIndex] = {
        ...updatedExercises[currentExerciseIndex],
        weight
      };

      setWorkout({
        ...workout,
        exercises: updatedExercises
      });
    } catch (error) {
      console.error('Erreur dans updateExerciseWeight:', error);
    }
  };

  const handleWeightChange = () => {
    try {
      if (!currentExercise) {
        console.warn('handleWeightChange: currentExercise est null');
        return;
      }

      const newWeight = parseFloat(weightInput);
      if (!isNaN(newWeight) && newWeight >= 0) {
        updateExerciseWeight(newWeight);
        setInitialWeight(newWeight);
      } else {
        console.warn('handleWeightChange: poids invalide', weightInput);
      }
    } catch (error) {
      console.error('Erreur dans handleWeightChange:', error);
    } finally {
      setShowWeightModal(false);
      Keyboard.dismiss();
    }
  };

  const finishWorkout = async () => {
    if (workout) {
      try {
        await recordWorkoutCompletion(workout, Math.max(1, Math.round(elapsedTime / 60)));

        const exercises = workout.exercises.map(ex => ({
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight,
        }));

        await openAICoachingService.saveWorkoutHistory(
          workout.name,
          exercises,
          Math.max(1, Math.round(elapsedTime / 60))
        );

        setTimeout(() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)/');
          }
        }, 100);
      } catch (error) {
        console.error('Erreur lors de l\'enregistrement de la séance dans l\'historique:', error);

        setTimeout(() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)/');
          }
        }, 100);
      }
    }
  };

  const quitWorkout = () => {
    Alert.alert(
      'Quitter la séance',
      'Êtes-vous sûr de vouloir quitter cette séance ? Votre progression ne sera pas enregistrée.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: () => {
            setTimeout(() => {
              router.back();
            }, 100);
          }
        }
      ]
    );
  };

  const getTechniqueInfo = () => {
    if (!baseExercise) return '';

    const infoText = getTechniqueInfoText(
      baseExercise,
      currentSetIndex,
      currentSubExerciseIndex,
      currentDropIndex,
      currentMiniSetIndex
    );

    if (infoText) return infoText;

    switch (currentTechnique) {
      case TechniqueType.PYRAMID:
        return `Pyramide - Série ${currentSetIndex + 1}`;

      case TechniqueType.REVERSE_PYRAMID:
        return `Pyramide inversée - Série ${currentSetIndex + 1}`;

      default:
        return '';
    }
  };

  const getRestDuration = () => {
    if (!baseExercise || !currentExercise) return 60;

    if (isTransitioningExercise) {
      return workout?.restTimeBetweenExercises || 90;
    }

    return getRestTimeForTechnique(
      baseExercise,
      currentSetIndex,
      currentSubExerciseIndex,
      currentDropIndex,
      currentMiniSetIndex
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Chargement de la séance...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (workoutComplete) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.completedContainer}>
          <View style={styles.completedOverlay}>
            <Text style={styles.completedTitle}>Séance terminée !</Text>
            <Text style={styles.completedSubtitle}>Félicitations pour votre effort</Text>

            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Clock size={24} color="#fff" />
                <Text style={styles.statValue}>{formatElapsedTime(elapsedTime)}</Text>
                <Text style={styles.statLabel}>Durée</Text>
              </View>

              <View style={styles.statItem}>
                <Dumbbell size={24} color="#fff" />
                <Text style={styles.statValue}>{workout?.exercises.length}</Text>
                <Text style={styles.statLabel}>Exercices</Text>
              </View>

              <View style={styles.statItem}>
                <ChevronRight size={24} color="#fff" />
                <Text style={styles.statValue}>
                  {workout?.exercises.reduce((total, ex) => total + (ex.sets * ex.reps), 0)}
                </Text>
                <Text style={styles.statLabel}>Répétitions</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.finishButton}
              onPress={finishWorkout}
            >
              <Text style={styles.finishButtonText}>Terminer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={quitWorkout} style={styles.backButton}>
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{workout?.name}</Text>
          <Text style={styles.headerSubtitle}>
            Exercice {currentExerciseIndex + 1} sur {workout?.exercises.length}
          </Text>
        </View>
        <View style={styles.timerContainer}>
          <Clock size={16} color="#648564" />
          <Text style={styles.timerText}>{formatElapsedTime(elapsedTime)}</Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {isResting ? (
          <RestTimer
            duration={getRestDuration()}
            onComplete={completeRest}
            currentExercise={currentExercise!}
            onWeightChange={updateExerciseWeight}
            onSkipRest={completeRest}
            techniqueInfo={getTechniqueInfo()}
            aiFeedback={currentFeedback ? {
              correction: currentFeedback.correction,
              adjustment: currentFeedback.adjustment,
              instruction: currentFeedback.instruction
            } : undefined}
            onExtraSet={() => {
              setIsResting(false);
              setIsTransitioningExercise(false);
              setCurrentReps(0);
              setLastRepTime(null);
              setRepSpeed('normal');
              setCurrentFeedback(null);
            }}
          />
        ) : (
          <>
            <View style={styles.exerciseHeader}>
              <Text style={styles.exerciseName}>{currentExercise?.name}</Text>
              <Text style={styles.exerciseSet}>
                {baseExercise?.sets === 0
                  ? `Série ${currentSetIndex + 1}/∞`
                  : `Série ${currentSetIndex + 1}/${baseExercise?.sets}`}
              </Text>
              {getTechniqueInfo() && (
                <View style={styles.techniqueBadge}>
                  <Text style={styles.techniqueInfo}>{getTechniqueInfo()}</Text>
                </View>
              )}
            </View>

            <View style={styles.exerciseDetails}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Poids</Text>
                <TouchableOpacity
                  style={styles.weightDisplay}
                  onPress={() => {
                    setWeightInput(currentExercise?.weight.toString() || '0');
                    setShowWeightModal(true);
                  }}
                >
                  <Text style={styles.detailValue}>{currentExercise?.weight} kg</Text>
                  <Edit size={14} color="#648564" />
                </TouchableOpacity>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Répétitions</Text>
                <Text style={styles.detailValue}>
                  {currentExercise?.reps === 0 ? "∞" : currentExercise?.reps}
                </Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Repos</Text>
                <Text style={styles.detailValue}>{currentExercise?.restTime}s</Text>
              </View>
            </View>

            <RepCounter
              currentReps={currentReps}
              totalReps={currentExercise?.reps || 0}
              onComplete={moveToNextSet}
              repSpeed={repSpeed}
              onNextSet={manualMoveToNextSet}
              isManualMode={isManualMode}
              techniqueType={currentTechnique}
              velocity={velocity}
              power={power}
              quality={quality}
              fatigue={fatigue}
            />

            <View style={styles.actionArea}>
              <TouchableOpacity
                style={styles.repButton}
                onPress={simulateRepDetection}
              >
                <Text style={styles.repButtonText}>Enregistrer une répétition</Text>
              </TouchableOpacity>

              {isManualMode && (
                <TouchableOpacity
                  style={styles.nextExerciseButton}
                  onPress={manualMoveToNextExercise}
                >
                  <Text style={styles.nextExerciseButtonText}>Exercice suivant</Text>
                  <SkipForward size={18} color="#fff" />
                </TouchableOpacity>
              )}
            </View>

          </>
        )}
      </ScrollView>

      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.controlButton, isPaused && styles.controlButtonActive]}
          onPress={togglePause}
        >
          {isPaused ? (
            <Play size={24} color="#648564" />
          ) : (
            <Pause size={24} color="#648564" />
          )}
          <Text style={styles.controlButtonText}>{isPaused ? 'Continuer' : 'Pause'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={skipToNextExercise}
        >
          <SkipForward size={24} color="#648564" />
          <Text style={styles.controlButtonText}>Passer</Text>
        </TouchableOpacity>
      </View>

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
                style={styles.weightModalCancelButton}
                onPress={() => setShowWeightModal(false)}
              >
                <Text style={styles.weightModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.weightModalConfirmButton}
                onPress={handleWeightChange}
              >
                <Text style={styles.weightModalConfirmText}>Confirmer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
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
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F4F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  timerText: {
    fontSize: 14,
    color: '#648564',
    marginLeft: 6,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  exerciseHeader: {
    marginBottom: 12,
    alignItems: 'center',
  },
  exerciseName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
    textAlign: 'center',
  },
  exerciseSet: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
  },
  techniqueBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 8,
  },
  techniqueInfo: {
    fontSize: 13,
    color: '#648564',
    fontWeight: '600',
  },
  actionArea: {
    marginTop: 10,
  },
  repButton: {
    backgroundColor: '#648564',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  repButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  repCounterContainer: {
    marginVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  repCircleContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  repCircleWrapper: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repCircle: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 6,
    borderColor: '#648564',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  repCounterText: {
    fontSize: 48,
    fontWeight: '700',
    color: '#333',
  },
  completedText: {
    color: '#648564',
  },
  repLabel: {
    fontSize: 14,
    color: '#999',
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 2,
  },
  completedLabel: {
    fontSize: 12,
    color: '#648564',
    fontWeight: '700',
    marginTop: 4,
    letterSpacing: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  statLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
    marginBottom: 2,
  },
  statUnit: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  fatigueSection: {
    marginBottom: 10,
  },
  fatigueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  fatigueLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '600',
    letterSpacing: 1,
  },
  fatiguePercentage: {
    fontSize: 15,
    color: '#333',
    fontWeight: '700',
  },
  fatigueBarContainer: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  fatigueBar: {
    height: '100%',
    backgroundColor: '#FF9500',
    borderRadius: 4,
  },
  feedbackContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  feedbackText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '600',
    textAlign: 'center',
  },
  progressBarContainer: {
    height: 12,
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    overflow: 'hidden',
    width: '100%',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#648564',
    borderRadius: 6,
  },
  speedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  speedText: {
    fontSize: 14,
    marginLeft: 5,
    fontWeight: '500',
  },
  nextSetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 10,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  nextSetButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 8,
  },
  nextExerciseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  nextExerciseButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 6,
  },
  exerciseDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  detailItem: {
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 10,
    color: '#999',
    marginBottom: 4,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  weightDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F5F5',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  controlButtonActive: {
    backgroundColor: '#E8F5E9',
    borderColor: '#648564',
  },
  controlButtonText: {
    fontSize: 14,
    color: '#648564',
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: '#666',
  },
  restTimerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  restTimerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
  },
  restTechniqueInfo: {
    fontSize: 14,
    color: '#648564',
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  restTimerText: {
    fontSize: 72,
    fontWeight: '700',
    color: '#648564',
    marginBottom: 24,
  },
  restTimerSubtext: {
    fontSize: 15,
    color: '#666',
    marginTop: 24,
    textAlign: 'center',
  },
  restActionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 24,
    gap: 12,
  },
  extraSetButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#648564',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 6,
  },
  extraSetButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  skipRestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0E0E0',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 6,
  },
  skipRestButtonText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '600',
  },
  weightAdjustContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    marginTop: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  weightAdjustLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  weightValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
  },
  completedContainer: {
    flex: 1,
    backgroundColor: '#648564',
  },
  completedOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  completedTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  completedSubtitle: {
    fontSize: 19,
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: 48,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 40,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginVertical: 10,
  },
  statLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  finishButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 48,
    paddingVertical: 18,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  finishButtonText: {
    color: '#648564',
    fontSize: 19,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weightModalContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  weightModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  weightModalInput: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
    width: '100%',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  weightModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  weightModalCancelButton: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '48%',
    alignItems: 'center',
  },
  weightModalCancelText: {
    fontSize: 16,
    color: '#333',
  },
  weightModalConfirmButton: {
    backgroundColor: '#648564',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '48%',
    alignItems: 'center',
  },
  weightModalConfirmText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  aiFeedbackCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    marginBottom: 20,
    width: '100%',
    borderWidth: 2,
    borderColor: '#E8F5E9',
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  aiFeedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  aiFeedbackTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#648564',
  },
  aiFeedbackSection: {
    marginTop: 8,
  },
  aiFeedbackLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  aiFeedbackInstruction: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    paddingVertical: 8,
  },
  aiFeedbackText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
});
