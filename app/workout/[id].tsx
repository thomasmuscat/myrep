import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, TextInput, Keyboard, Modal, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Play, Pause, SkipForward, ChevronRight, Clock, Dumbbell, Pencil as Edit, ArrowRight, Plus, Sparkles } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { getWorkoutById, Workout, Exercise, recordWorkoutCompletion, summarizeCompleted, CompletedExerciseInput, SessionRecap } from '../../components/WorkoutStorage';
import { aiSubscriptionService, type AIFeature } from '../../components/AISubscriptionService';
import RecapCard from '../../components/session/RecapCard';
import { TechniqueType } from '../../components/TrainingTechniques';
import {
  getExerciseWithTechnique,
  getTotalSubExercises,
  getRestTimeForTechnique,
  getTechniqueInfoText
} from '../../components/TechniqueExecution';
import { coachService, SeriesFeedback, SeriesPerformance, type TestSessionPayload } from '../../components/CoachService';
import { DeviceManager, useDevice } from '../../components/device/DeviceManager';
import type { RepEvent } from '../../components/device/protocol';
import { analyzeSet, finalizeSetEvents, liveMetricsFrom, type SetSensorSummary } from '../../components/device/setAnalysis';
import { useLiveMotion } from '../../components/session/live/useLiveMotion';
import LiveSetPanel from '../../components/session/live/LiveSetPanel';
import SetRecapCard, { type SetRecapData } from '../../components/session/live/SetRecapCard';
import { decideNextSet, decisionPayload, type SetDecision } from '../../components/device/setDecision';
import SetAnalysisCard from '../../components/session/SetAnalysisCard';
import { saveSessionMPI } from '../../components/MPICalculationService';
import SensorPanel from '../../components/session/SensorPanel';
import { getVibratePref } from '../../components/session/sessionPrefs';
import { REP_FLAGS } from '../../components/device/protocol';

function RepCounter({
  currentReps,
  totalReps,
  onComplete,
  repSpeed = 'normal',
  onNextSet,
  isManualMode,
  techniqueType,
  liveMetrics = null,
  compact = false
}: {
  currentReps: number,
  totalReps: number,
  onComplete: () => void,
  repSpeed?: 'slow' | 'normal' | 'fast',
  onNextSet: () => void,
  isManualMode: boolean,
  techniqueType?: TechniqueType,
  /**
   * Mesures issues du capteur MyRep. `null` tant qu'aucun capteur réel n'est connecté :
   * on n'affiche alors AUCUNE vitesse/puissance/qualité plutôt que des valeurs inventées.
   */
  liveMetrics?: { velocity: number; power: number; quality: number; fatigue: number } | null,
  /** Le panneau « en direct » affiche déjà le compteur et les mesures : on ne garde que les boutons. */
  compact?: boolean
}) {
  const quality = liveMetrics?.quality ?? 0;
  const progress = useSharedValue(0);
  const circleProgress = useSharedValue(0);

  const getQualityColor = (quality: number) => {
    if (quality >= 70) return '#4CD964';
    if (quality >= 50) return '#FF9500';
    return '#FF3B30';
  };

  const getFeedbackMessage = () => {
    if (currentReps === totalReps) return 'Série terminée';
    if (!liveMetrics) return '';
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

  // Intentionnel : valeurs animées stables / exécution au montage ou à chaque changement listé.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentReps, totalReps, quality]);


  const feedback = getFeedbackMessage();

  return (
    <View style={styles.repCounterContainer}>
      {!compact && (<>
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

      {liveMetrics && (<>
      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>VITESSE</Text>
          <Text style={styles.statValue}>{liveMetrics.velocity.toFixed(2)}</Text>
          <Text style={styles.statUnit}>m/s</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>PUISSANCE</Text>
          <Text style={styles.statValue}>{liveMetrics.power}</Text>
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
          <Text style={styles.fatiguePercentage}>{liveMetrics.fatigue}%</Text>
        </View>
        <View style={styles.fatigueBarContainer}>
          <View style={[styles.fatigueBar, { width: `${liveMetrics.fatigue}%` }]} />
        </View>
      </View>
      </>)}
      </>)}

      {!compact && !!feedback && (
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

      {/* Arrêt avant l'objectif : la série est enregistrée et analysée comme telle. */}
      {!isManualMode && totalReps > 0 && currentReps > 0 && currentReps < totalReps && (
        <TouchableOpacity style={styles.endSetEarlyButton} onPress={onNextSet} accessibilityRole="button">
          <Text style={styles.endSetEarlyText}>Terminer la série ici ({currentReps}/{totalReps})</Text>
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
  aiFeedback,
  decision,
  recap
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
    instruction: string,
    nextWeightKg?: number | null,
    nextReps?: number | null,
    restSeconds?: number | null
  },
  decision?: SetDecision | null,
  recap?: SetRecapData | null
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
  // Intentionnel : valeurs animées stables / exécution au montage ou à chaque changement listé.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    progress.value = withTiming(timeLeft / duration, {
      duration: 1000,
      easing: Easing.linear,
    });
  // Intentionnel : valeurs animées stables / exécution au montage ou à chaque changement listé.
  // eslint-disable-next-line react-hooks/exhaustive-deps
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

      {decision && (
        <SetAnalysisCard
          decision={decision}
          currentWeight={currentExercise.weight}
          onApply={onWeightChange}
        />
      )}

      {recap && recap.events.length > 0 && <SetRecapCard data={recap} />}

      {aiFeedback && (aiFeedback.correction || aiFeedback.adjustment || aiFeedback.instruction) && (
        <View style={styles.aiFeedbackCard}>
          <View style={styles.aiFeedbackHeader}>
            <Sparkles size={18} color="#648564" />
            <Text style={styles.aiFeedbackTitle}>Coach IA</Text>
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

          {(aiFeedback.nextReps != null || aiFeedback.restSeconds != null) && (
            <Text style={styles.aiFeedbackText}>
              Série suivante :
              {aiFeedback.nextReps != null ? ` ${aiFeedback.nextReps} répétitions` : ''}
              {aiFeedback.nextReps != null && aiFeedback.restSeconds != null ? ' ·' : ''}
              {aiFeedback.restSeconds != null ? ` repos ${aiFeedback.restSeconds} s` : ''}
            </Text>
          )}

          {/* La charge suggérée n'est plus appliquée automatiquement : l'utilisateur garde la main. */}
          {aiFeedback.nextWeightKg != null && aiFeedback.nextWeightKg !== currentExercise.weight && (
            <TouchableOpacity
              style={styles.weightDisplay}
              onPress={() => onWeightChange(aiFeedback.nextWeightKg as number)}
              accessibilityRole="button"
            >
              <Text style={styles.weightValue}>Appliquer {String(aiFeedback.nextWeightKg).replace('.', ',')} kg</Text>
            </TouchableOpacity>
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
          <Edit size={16} color="#648564" />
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

  const [currentFeedback, setCurrentFeedback] = useState<SeriesFeedback | null>(null);
  /** Analyse de la dernière série par le moteur MyRep (affichée pendant le repos). */
  const [setDecision, setSetDecision] = useState<SetDecision | null>(null);
  /** Séries réellement effectuées, dans l'ordre de réalisation des exercices. */
  const [performed, setPerformed] = useState<CompletedExerciseInput[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  /** Fonctionnalités IA de la formule (null tant que non chargées : aucun appel IA). */
  const [aiFeatures, setAiFeatures] = useState<Record<AIFeature, boolean> | null>(null);
  /** Entrée d'historique créée à l'enregistrement (évite un double enregistrement). */
  const [savedHistoryId, setSavedHistoryId] = useState<string | null>(null);
  /** L'écran de fin reste affiché (récap) : le bouton devient « Fermer ». */
  const [finished, setFinished] = useState(false);
  const [recap, setRecap] = useState<SessionRecap | null>(null);
  const [recapLoading, setRecapLoading] = useState(false);
  const [recapError, setRecapError] = useState<string | null>(null);

  // --- Boîtier MyRep (réel ou simulateur) ---------------------------------
  const device = useDevice();
  const sensorSource = device.status === 'connected' ? device.device?.transport ?? null : null;
  /** Répétitions mesurées par le capteur pour la série en cours. */
  const [setEvents, setSetEvents] = useState<RepEvent[]>([]);
  const setEventsRef = useRef<RepEvent[]>([]);
  const [bodyWeightKg, setBodyWeightKg] = useState<number | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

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
            setInitialWeight(currentExercise.weight ?? 0);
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

  // Réinitialise l'état de la technique à chaque changement d'exercice (synchronisation volontaire).
  useEffect(() => {
    if (currentExercise) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsManualMode(currentExercise.reps === 0 || currentExercise.sets === 0);
      setInitialWeight(currentExercise.weight);
      setCurrentDropIndex(0);
      setCurrentMiniSetIndex(0);
    }
  }, [currentExerciseIndex, currentExercise]);

  // Poids de corps (Power Index) et fonctionnalités IA de la formule.
  useEffect(() => {
    coachService.getUserProfile().then(p => setBodyWeightKg(p?.weight_kg ?? null)).catch(() => {});
    aiSubscriptionService.getFeatures().then(setAiFeatures).catch(() => setAiFeatures(null));
  }, []);

  const setIsLive = !isResting && !isPaused && !loading && !workoutComplete && !!currentExercise;

  // Mouvement de la charge en direct (courbe, jauge) et profil de vitesse de chaque rep (récap).
  const { motion, frame: liveFrame } = useLiveMotion(setIsLive && !!sensorSource);
  const tracesRef = useRef<number[][]>([]);
  const [lastRecap, setLastRecap] = useState<SetRecapData | null>(null);
  /** Série menée à l'échec (case à cocher) : sert au 1RM estimé par les reps, avec ou sans boîtier. */
  const [toFailure, setToFailure] = useState(false);

  // Indique au boîtier le début et la fin de chaque série (il ne compte que pendant une série).
  useEffect(() => {
    if (!sensorSource || !setIsLive || !currentExercise) return;
    DeviceManager.startSet({
      exerciseName: currentExercise.name,
      targetReps: currentExercise.reps,
      loadKg: currentExercise.weight ?? 0,
      tempo: currentExercise.tempo,
    });
    return () => {
      DeviceManager.endSet();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sensorSource, setIsLive, currentExerciseIndex, currentSubExerciseIndex, currentSetIndex, currentDropIndex, currentMiniSetIndex]);

  const clearSetEvents = () => {
    setEventsRef.current = [];
    tracesRef.current = [];
    setSetEvents([]);
  };

  /** Enregistre une série effectuée (uniquement si au moins une répétition a été comptée). */
  const recordSet = (exerciseName: string, setNumber: number, reps: number, weight: number): SetSensorSummary | undefined => {
    const events = setEventsRef.current;
    const traces = tracesRef.current;
    clearSetEvents();
    const failed = toFailure;
    setToFailure(false);
    if (reps <= 0) {
      setLastRecap(null);
      return undefined;
    }
    const sensor = sensorSource && events.length
      ? analyzeSet(events, { loadKg: weight ?? 0, tempo: currentExercise?.tempo, bodyWeightKg, source: sensorSource, exercise: exerciseName }) ?? undefined
      : undefined;
    setLastRecap(sensorSource && events.length ? { events: finalizeSetEvents(events), traces, reserve: sensor?.reserve ?? null } : null);
    const set = {
      setNumber,
      reps: Math.max(0, reps - (sensor?.setupMovements ?? 0)),
      weight: weight ?? 0,
      completedAt: new Date().toISOString(),
      sensor,
      ...(failed ? { toFailure: true } : {}),
    };
    setPerformed(prev => {
      const index = prev.findIndex(e => e.name === exerciseName);
      if (index === -1) return [...prev, { name: exerciseName, sets: [set] }];
      const next = [...prev];
      next[index] = { ...next[index], sets: [...next[index].sets, set] };
      return next;
    });
    return sensor;
  };

  /**
   * Comptage manuel d'une répétition.
   * Tant que le boîtier MyRep n'est pas réellement connecté (BluetoothManager est
   * aujourd'hui une simulation), aucune mesure biomécanique n'est générée ici.
   */
  const vibrateRef = useRef(true);
  useEffect(() => {
    getVibratePref().then((on) => (vibrateRef.current = on)).catch(() => {});
  }, []);

  const countRep = (event?: RepEvent) => {
    if (isPaused || isResting || !currentExercise) return;

    if (event) {
      tracesRef.current = [...tracesRef.current, motion.velocityTrace(event.deviceTimeMs, event.concentricMs)];
      setEventsRef.current = [...setEventsRef.current, event];
      setSetEvents(setEventsRef.current);
    }

    const now = Date.now();
    if (lastRepTime !== null && currentReps > 0) {
      const timeDiff = now - lastRepTime;
      setRepSpeed(timeDiff < 1000 ? 'fast' : timeDiff > 2000 ? 'slow' : 'normal');
    }
    setLastRepTime(now);

    if (vibrateRef.current) {
      // Rep complète : vibration courte. Demi-rep : double vibration d'alerte.
      const partial = event ? (event.flags & REP_FLAGS.partial) !== 0 : false;
      (partial
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      ).catch(() => {});
    }

    if (currentExercise.reps === 0) {
      setCurrentReps(prev => prev + 1);
    } else {
      setCurrentReps(prev => Math.min(prev + 1, currentExercise.reps));
    }
  };

  // Chaque rep détectée par le boîtier passe par le même comptage que le bouton manuel.
  const countRepRef = useRef(countRep);
  useEffect(() => {
    countRepRef.current = countRep;
  });
  useEffect(() => DeviceManager.onRep(event => countRepRef.current(event)), []);

  const liveMetrics = sensorSource && setEvents.length
    ? liveMetricsFrom(setEvents, currentExercise?.weight ?? 0, currentExercise?.tempo)
    : null;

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

    const previousSets = performed.find(e => e.name === currentExercise.name)?.sets ?? [];
    const sensor = recordSet(currentExercise.name, currentSetIndex + 1, currentReps, currentExercise.weight);
    // Les gestes de mise en place (sortir la barre…) comptés en direct sont retirés en fin de série.
    const repsDone = Math.max(0, currentReps - (sensor?.setupMovements ?? 0));

    // Moteur de décision MyRep : toutes les formules, sans connexion.
    const decision = repsDone > 0
      ? decideNextSet({
          reps: repsDone,
          targetReps: currentExercise.reps || null,
          loadKg: currentExercise.weight ?? 0,
          sensor,
          previous: previousSets,
        })
      : null;
    setSetDecision(decision);

    // Toutes les mesures du boîtier (ou du simulateur, marquées comme telles) vont au coach IA.
    const seriesPerformance: SeriesPerformance = {
      exercise_name: currentExercise.name,
      weight_kg: currentExercise.weight ?? 0,
      reps: repsDone,
      set_number: currentSetIndex + 1,
      target_reps: currentExercise.reps || null,
      tempo: currentExercise.tempo ?? null,
      ...(sensor ? {
        source: sensor.source,
        rep_velocities: sensor.repVelocities,
        best_velocity: sensor.bestVelocity,
        partial_reps: sensor.partialReps,
        tempo_score: sensor.tempoScore,
        velocity: sensor.meanVelocity,
        rep_speed_avg: sensor.meanVelocity,
        rep_speed_last: sensor.repVelocities[sensor.repVelocities.length - 1],
        power: sensor.powerW,
        quality: sensor.quality,
        rom_percent: sensor.romPercent,
        fatigue_index: sensor.velocityLossPercent,
        bounce_flag: sensor.bounceReps > 0,
        sway_flag: sensor.swayReps > 0,
      } : {}),
    };

    // Conseil après chaque série : formule Premium uniquement.
    setCurrentFeedback(null);
    const setsRemaining = Math.max(0, baseExercise.sets - (currentSetIndex + 1));
    const nextExerciseName = workout.exercises[currentExerciseIndex + 1]?.name ?? null;
    // Pas de conseil après la toute dernière série : le récap de fin de séance prend le relais.
    const isLastSet = setsRemaining === 0 && !nextExerciseName;
    if (aiFeatures?.series_feedback && repsDone > 0 && !isLastSet) {
      coachService.getSeriesFeedback(seriesPerformance, {
        next: {
          sets_remaining: setsRemaining,
          planned_weight_kg: currentExercise.weight ?? null,
          planned_reps: currentExercise.reps || null,
          planned_rest_seconds: currentExercise.restTime ?? null,
          next_exercise: nextExerciseName,
        },
        previous_sets: previousSets.map(set => ({
          reps: set.reps,
          weight: set.weight,
          velocity: set.sensor?.meanVelocity ?? null,
          velocity_loss: set.sensor?.velocityLossPercent ?? null,
          partial_reps: set.sensor?.partialReps ?? null,
        })),
        engine: decision ? decisionPayload(decision) : undefined,
      })
        .then(feedback => setCurrentFeedback(feedback))
        .catch(error => console.error('Conseil IA indisponible :', error));
    }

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

  /** Fin de série à la main (comptage libre, ou arrêt avant l'objectif) : même analyse qu'une série complète. */
  const manualMoveToNextSet = () => {
    moveToNextSet();
  };

  const manualMoveToNextExercise = () => {
    if (!workout) return;

    if (currentExercise) {
      recordSet(currentExercise.name, currentSetIndex + 1, currentReps, currentExercise.weight);
    }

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

    if (currentExercise && !isResting) {
      recordSet(currentExercise.name, currentSetIndex + 1, currentReps, currentExercise.weight);
    }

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

  const leaveSession = () => {
    setTimeout(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    }, 100);
  };

  /**
   * Enregistre UNE entrée d'historique avec les séries réellement effectuées.
   * Renvoie l'identifiant de l'entrée (null si rien à enregistrer), ou false en cas d'échec.
   */
  const saveSession = async (): Promise<string | null | false> => {
    if (!workout) return false;
    if (savedHistoryId) return savedHistoryId;
    // Séance de test au simulateur : jamais enregistrée (ni historique, ni stats, ni Power Index).
    if (performed.length === 0 || isTestSession) return null;

    try {
      setIsSaving(true);
      const entry = await recordWorkoutCompletion(
        workout.name,
        Math.max(1, Math.round(elapsedTime / 60)),
        performed,
        workout.id
      );
      setSavedHistoryId(entry.id);
      // Power Index : uniquement les séries mesurées par le vrai boîtier.
      if (entry.userId) {
        saveSessionMPI(entry.userId, entry.id, performed, bodyWeightKg).catch(error =>
          console.warn('Power Index non enregistré :', error)
        );
      }
      return entry.id;
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement de la séance dans l\'historique:', error);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  /** Séance de test : faite avec le simulateur. */
  const isTestSession = performed.some(ex => ex.sets.some(set => set.sensor?.source === 'simulator'));

  /** Ce qu'on envoie au coach pour le récap d'une séance de test (non enregistrée). */
  const testSessionPayload = (): TestSessionPayload => {
    const { exercises, totalVolume } = summarizeCompleted(performed);
    return {
      workout_name: workout?.name ?? 'Séance de test',
      duration_minutes: Math.max(1, Math.round(elapsedTime / 60)),
      total_volume: totalVolume,
      exercises,
    };
  };

  /** Demande le récap IA (formules Coach et Premium) : séance enregistrée, ou séance de test. */
  const loadRecap = async (historyId: string | null) => {
    setFinished(true);
    setRecapLoading(true);
    setRecapError(null);
    try {
      setRecap(await coachService.getSessionRecap(historyId ?? testSessionPayload()));
    } catch (error) {
      setRecapError(error instanceof Error ? error.message : 'Récap indisponible pour le moment.');
    } finally {
      setRecapLoading(false);
    }
  };

  /**
   * Enregistre la séance. Avec `withRecap`, si la formule inclut le récap, l'écran de fin
   * reste affiché pour présenter le récap IA ; sinon on quitte la séance.
   */
  const finishWorkout = async (withRecap = true) => {
    const saved = await saveSession();
    if (saved === false) {
      Alert.alert(
        'Enregistrement impossible',
        'La séance n\'a pas pu être enregistrée. Vérifiez votre connexion et réessayez.',
        [
          { text: 'Réessayer', onPress: () => finishWorkout(withRecap) },
          { text: 'Quitter sans enregistrer', style: 'destructive', onPress: leaveSession },
        ]
      );
      return;
    }
    if (withRecap && (saved || isTestSession) && aiFeatures?.session_recap && workoutComplete) {
      loadRecap(saved || null);
      return;
    }
    leaveSession();
  };

  const quitWorkout = () => {
    if (performed.length === 0) {
      Alert.alert(
        'Quitter la séance',
        'Aucune série n\'a encore été enregistrée. Quitter la séance ?',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Quitter', style: 'destructive', onPress: leaveSession },
        ]
      );
      return;
    }

    if (isTestSession) {
      Alert.alert(
        'Quitter la séance de test',
        'Les séances faites avec le simulateur ne sont pas enregistrées. Quitter ?',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Quitter', style: 'destructive', onPress: leaveSession },
        ]
      );
      return;
    }

    Alert.alert(
      'Quitter la séance',
      'Voulez-vous enregistrer les séries déjà effectuées ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Enregistrer et quitter', onPress: () => finishWorkout(false) },
        { text: 'Quitter sans enregistrer', style: 'destructive', onPress: leaveSession },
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
        <ScrollView style={styles.completedContainer} contentContainerStyle={styles.completedOverlay}>
          <View style={styles.completedInner}>
            <Text style={styles.completedTitle}>Séance terminée !</Text>
            <Text style={styles.completedSubtitle}>Félicitations pour votre effort</Text>

            <View style={styles.statsContainer}>
              <View style={styles.summaryItem}>
                <Clock size={24} color="#fff" />
                <Text style={styles.summaryValue}>{formatElapsedTime(elapsedTime)}</Text>
                <Text style={styles.summaryLabel}>Durée</Text>
              </View>

              <View style={styles.summaryItem}>
                <Dumbbell size={24} color="#fff" />
                <Text style={styles.summaryValue}>
                  {performed.reduce((total, ex) => total + ex.sets.length, 0)}
                </Text>
                <Text style={styles.summaryLabel}>Séries</Text>
              </View>

              <View style={styles.summaryItem}>
                <ChevronRight size={24} color="#fff" />
                <Text style={styles.summaryValue}>
                  {performed.reduce((total, ex) => total + ex.sets.reduce((sum, set) => sum + set.reps, 0), 0)}
                </Text>
                <Text style={styles.summaryLabel}>Répétitions</Text>
              </View>
            </View>

            {(() => {
              const sensorSets = performed.flatMap(ex => ex.sets).filter(set => set.sensor);
              if (sensorSets.length === 0) return null;
              const avgOf = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
              const velocity = avgOf(sensorSets.map(set => set.sensor!.meanVelocity));
              const quality = Math.round(avgOf(sensorSets.map(set => set.sensor!.quality)));
              const mpiValues = sensorSets.map(set => set.sensor!.mpi?.basic).filter((v): v is number => v != null);
              const simulated = sensorSets.some(set => set.sensor!.source === 'simulator');
              return (
                <View style={styles.sensorSummary}>
                  <Text style={styles.sensorSummaryTitle}>
                    Mesures du boîtier{simulated ? ' (simulateur)' : ''}
                  </Text>
                  <Text style={styles.sensorSummaryText}>
                    Vitesse moyenne {velocity.toFixed(2)} m/s · Qualité {quality} %
                    {mpiValues.length ? ` · MPI ${avgOf(mpiValues).toFixed(2)}` : ''}
                  </Text>
                  {simulated && (
                    <Text style={styles.sensorSummaryNote}>
                      Séance de test au simulateur : elle n'est pas enregistrée.
                    </Text>
                  )}
                </View>
              );
            })()}

            {(recap || recapLoading || recapError) && (
              <RecapCard
                recap={recap}
                loading={recapLoading}
                error={recapError}
                onRetry={() => loadRecap(savedHistoryId)}
              />
            )}

            <TouchableOpacity
              style={styles.finishButton}
              onPress={finished ? leaveSession : () => finishWorkout(true)}
              disabled={isSaving || recapLoading}
            >
              {isSaving
                ? <ActivityIndicator color="#648564" />
                : (
                  <Text style={styles.finishButtonText}>
                    {finished
                      ? 'Fermer'
                      : aiFeatures?.session_recap
                        ? (isTestSession ? 'Voir mon récap (test)' : 'Enregistrer et voir mon récap')
                        : 'Terminer'}
                  </Text>
                )}
            </TouchableOpacity>
          </View>
        </ScrollView>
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
            decision={setDecision}
            recap={lastRecap}
            aiFeedback={currentFeedback ? {
              correction: currentFeedback.correction,
              adjustment: currentFeedback.adjustment,
              instruction: currentFeedback.instruction,
              nextWeightKg: currentFeedback.next_weight_kg,
              nextReps: currentFeedback.next_reps,
              restSeconds: currentFeedback.instruction ? currentFeedback.rest_seconds : null
            } : undefined}
            onExtraSet={() => {
              clearSetEvents();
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
                    setWeightInput(String(currentExercise?.weight ?? 0));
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

            {sensorSource && (
              <LiveSetPanel
                frame={liveFrame}
                events={setEvents}
                count={currentReps}
                target={currentExercise?.reps || 0}
                title={`${currentExercise?.name ?? ''} · ${currentExercise?.weight ?? 0} kg`}
                exercise={currentExercise?.name ?? ''}
              />
            )}

            <SensorPanel
              tempo={currentExercise?.tempo}
              lastRep={setEvents[setEvents.length - 1] ?? null}
              setActive={setIsLive && !!sensorSource}
            />

            <RepCounter
              compact={!!sensorSource}
              currentReps={currentReps}
              totalReps={currentExercise?.reps || 0}
              onComplete={moveToNextSet}
              repSpeed={repSpeed}
              onNextSet={manualMoveToNextSet}
              isManualMode={isManualMode}
              techniqueType={currentTechnique}
              liveMetrics={liveMetrics}
            />

            <TouchableOpacity
              style={[styles.failureToggle, toFailure && styles.failureToggleOn]}
              onPress={() => setToFailure((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: toFailure }}
              accessibilityLabel="Série menée à l'échec"
            >
              <View style={[styles.failureBox, toFailure && styles.failureBoxOn]}>
                {toFailure && <Text style={styles.failureCheck}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.failureTitle}>Série menée à l’échec</Text>
                <Text style={styles.failureSub}>Coche si tu ne pouvais pas faire une rep de plus : sert à estimer ton 1RM.</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.actionArea}>
              <TouchableOpacity
                style={styles.repButton}
                onPress={() => countRep()}
                accessibilityRole="button"
                accessibilityLabel="Compter une répétition"
              >
                <Text style={styles.repButtonText}>
                  {sensorSource ? '+1 répétition (manuel)' : '+1 répétition'}
                </Text>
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
  failureToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  failureToggleOn: { borderColor: '#648564', backgroundColor: '#E8F5E9' },
  failureBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#8BAD8B', alignItems: 'center', justifyContent: 'center' },
  failureBoxOn: { backgroundColor: '#648564', borderColor: '#648564' },
  failureCheck: { color: '#FFFFFF', fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 16 },
  failureTitle: { fontFamily: 'Inter-SemiBold', fontSize: 14, color: '#1A1A1A' },
  failureSub: { fontFamily: 'Inter-Regular', fontSize: 12, lineHeight: 16, color: '#6B7280', marginTop: 2 },
  endSetEarlyButton: {
    marginTop: 12,
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#648564',
  },
  endSetEarlyText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: '#648564',
  },
  sensorSummary: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
    width: '100%',
  },
  sensorSummaryTitle: {
    fontFamily: 'Ibrand',
    fontSize: 18,
    color: '#fff',
    marginBottom: 4,
  },
  sensorSummaryText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: '#fff',
  },
  sensorSummaryNote: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 6,
  },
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
    fontFamily: 'Ibrand',
    fontSize: 18,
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
    fontFamily: 'Ibrand',
    fontSize: 20,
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
    flexGrow: 1,
    justifyContent: 'center',
    padding: 32,
  },
  completedInner: {
    alignItems: 'center',
    width: '100%',
  },
  completedTitle: {
    fontFamily: 'Ibrand',
    fontSize: 36,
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
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginVertical: 10,
  },
  summaryLabel: {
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
    fontFamily: 'Ibrand',
    fontSize: 18,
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
    fontFamily: 'Ibrand',
    fontSize: 16,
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
