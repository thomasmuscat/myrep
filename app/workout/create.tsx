/**
 * Création d'une séance (refonte) : nom, objectif d'entraînement, exercices réglables en place,
 * récapitulatif (séries, durée, volume, séries par muscle). Le boîtier est un plus, pas un passage
 * obligé : la séance fonctionne avec ou sans lui.
 *
 * Fonctions conservées de l'ancien écran : description, catégorie (mêmes valeurs enregistrées :
 * Force, Masse, Explosivité, Endurance, Tonicité), séries / reps / charge / repos / tempo /
 * technique par exercice, repos entre exercices, enregistrement. L'interrupteur « séance publique »
 * est retiré : il n'était enregistré nulle part (aucune colonne, rien ne le lisait).
 */
import { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Plus, Search, X, ChevronDown, ChevronRight, Zap, Info, Sparkles, Bluetooth, Check } from 'lucide-react-native';
import { router } from 'expo-router';
import { Exercise, saveWorkout as saveWorkoutToStorage, TechniqueParameters } from '../../components/WorkoutStorage';
import { exerciseCategories, exercisesList, type ExerciseData } from '../../components/ExerciseData';
import { trainingTechniques, TechniqueType } from '../../components/TrainingTechniques';
import TechniqueConfigModal from '../../components/TechniqueConfigModal';
import { DeviceManager, useDevice } from '../../components/device/DeviceManager';
import { normalizeExercise } from '../../components/velocityProfile';
import { colors, fonts } from '../../constants/theme';

/** Identifiant local temporaire (avant enregistrement en base). */
const newLocalId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Objectifs : `value` est la catégorie enregistrée (inchangée), `label` ce qu'on affiche. */
const GOALS = [
  { value: 'Force', label: 'Force', sub: '1–5 reps · charges lourdes', reps: 5, rest: 180, rir: 'Garder 2 reps en réserve',
    hint: 'Peu de reps avec des charges lourdes et de longues pauses : tu apprends à produire plus de force.' },
  { value: 'Masse', label: 'Hypertrophie', sub: '6–12 reps · volume', reps: 10, rest: 90, rir: 'S’arrêter à 1–3 reps de l’échec',
    hint: 'Le muscle grossit avec le volume : assez de séries, des reps proches de l’échec (1 à 3 en réserve) et une exécution contrôlée.' },
  { value: 'Explosivité', label: 'Puissance', sub: '3–6 reps · explosif', reps: 4, rest: 150, rir: 'Garder 3 reps en réserve',
    hint: 'Charges moyennes poussées le plus vite possible, loin de l’échec, pour gagner en explosivité.' },
  { value: 'Endurance', label: 'Endurance', sub: '15+ reps · repos courts', reps: 15, rest: 60, rir: 'S’arrêter à 1–2 reps de l’échec',
    hint: 'Charges légères, beaucoup de reps et peu de repos : tu tiens l’effort plus longtemps.' },
  { value: 'Tonicité', label: 'Tonicité', sub: '10–15 reps · contrôle', reps: 12, rest: 60, rir: 'S’arrêter à 2–3 reps de l’échec',
    hint: 'Charges modérées et mouvement contrôlé : un travail complet, sans aller jusqu’à l’épuisement.' },
] as const;
type Goal = (typeof GOALS)[number];

const MUSCLE_GROUPS = exerciseCategories.filter((c) => ['pectoraux', 'dos', 'epaules', 'bras', 'jambes', 'abdominaux'].includes(c.id));
const muscleName = (id: string) => MUSCLE_GROUPS.find((g) => g.id === id)?.name ?? 'Autre';

/** Tempo cible (excentrique-pause-concentrique-pause) : mesuré par le boîtier pendant la séance. */
const TEMPO_PRESETS: (string | null)[] = [null, '2-0-1-0', '3-0-1-0', '3-1-1-0', '4-0-1-0', '2-1-X-0'];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const fr = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export default function CreateWorkoutScreen() {
  const device = useDevice();
  const [workoutName, setWorkoutName] = useState('');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  /** Groupe musculaire de chaque exercice ajouté (pour le récap « séries par muscle »). */
  const [muscleOf, setMuscleOf] = useState<Record<string, string>>({});
  const [goalValue, setGoalValue] = useState<Goal['value']>('Masse');
  const [openId, setOpenId] = useState<string | null>(null);
  const [restTimeBetweenExercises, setRestTimeBetweenExercises] = useState(90);
  const [isSaving, setIsSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMuscle, setPickerMuscle] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [showTechniqueModal, setShowTechniqueModal] = useState(false);
  const [selectedExerciseForTechnique, setSelectedExerciseForTechnique] = useState<string | null>(null);
  const [showTechniqueConfigModal, setShowTechniqueConfigModal] = useState(false);
  const [configTechniqueType, setConfigTechniqueType] = useState<TechniqueType>(TechniqueType.STANDARD);

  const goal = GOALS.find((g) => g.value === goalValue) ?? GOALS[1];
  const learned = useMemo(() => new Map(DeviceManager.learnedAmplitudes().map((a) => [normalizeExercise(a.exercise), a.romM])), []);

  // --- Exercices --------------------------------------------------------------------------
  const patch = (id: string, change: (ex: Exercise) => Partial<Exercise>) =>
    setExercises((list) => list.map((ex) => (ex.id === id ? { ...ex, ...change(ex) } : ex)));

  const addExercise = (data: ExerciseData) => {
    const id = newLocalId();
    setExercises((list) => [...list, { id, name: data.name, sets: 3, reps: goal.reps, weight: 0, restTime: goal.rest }]);
    setMuscleOf((m) => ({ ...m, [id]: data.category }));
    setOpenId(id);
    setPickerOpen(false);
    setSearchQuery('');
  };
  const removeExercise = (id: string) => {
    setExercises((list) => list.filter((ex) => ex.id !== id));
    if (openId === id) setOpenId(null);
  };
  const cycleTempo = (id: string) =>
    patch(id, (ex) => ({ tempo: TEMPO_PRESETS[(TEMPO_PRESETS.indexOf(ex.tempo ?? null) + 1) % TEMPO_PRESETS.length] }));

  const differsFromGoal = exercises.some((ex) => ex.reps !== goal.reps || ex.restTime !== goal.rest);
  const applyGoalToAll = () => setExercises((list) => list.map((ex) => ({ ...ex, reps: goal.reps, restTime: goal.rest })));

  // --- Poids exact ------------------------------------------------------------------------
  const openWeightModal = (exercise: Exercise) => {
    setSelectedExerciseId(exercise.id);
    setWeightInput(String(exercise.weight).replace('.', ','));
    setShowWeightModal(true);
  };
  const handleWeightConfirm = () => {
    const weight = parseFloat(weightInput.replace(',', '.'));
    if (selectedExerciseId && !isNaN(weight) && weight >= 0) patch(selectedExerciseId, () => ({ weight }));
    setShowWeightModal(false);
  };

  // --- Techniques -------------------------------------------------------------------------
  const updateExerciseTechnique = (exerciseId: string, techniqueType: TechniqueType, params?: TechniqueParameters, linkedExercises?: Exercise[]) =>
    patch(exerciseId, () => ({ techniqueType, techniqueParams: params, linkedExercises }));
  const handleTechniqueSelection = (techniqueType: TechniqueType) => {
    setShowTechniqueModal(false);
    if (techniqueType === TechniqueType.STANDARD) {
      if (selectedExerciseForTechnique) updateExerciseTechnique(selectedExerciseForTechnique, techniqueType);
    } else {
      setConfigTechniqueType(techniqueType);
      setShowTechniqueConfigModal(true);
    }
  };
  const handleTechniqueConfigSave = (params: TechniqueParameters, linkedExercises?: Exercise[]) => {
    if (selectedExerciseForTechnique) updateExerciseTechnique(selectedExerciseForTechnique, configTechniqueType, params, linkedExercises);
  };
  const techniqueName = (exercise: Exercise) =>
    !exercise.techniqueType || exercise.techniqueType === TechniqueType.STANDARD
      ? 'Standard'
      : trainingTechniques.find((t) => t.type === exercise.techniqueType)?.name || 'Standard';

  // --- Récapitulatif ----------------------------------------------------------------------
  const totalSets = exercises.reduce((s, ex) => s + ex.sets, 0);
  const durationMin = Math.max(1, Math.round(exercises.reduce((s, ex) => s + (ex.reps * 3 + ex.restTime) * ex.sets, 0) / 60));
  const volumeKg = exercises.reduce((s, ex) => s + ex.sets * ex.reps * ex.weight, 0);
  const perMuscle = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ex of exercises) {
      const name = muscleName(muscleOf[ex.id] ?? '');
      counts.set(name, (counts.get(name) ?? 0) + ex.sets);
    }
    const max = Math.max(1, ...counts.values());
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, sets]) => ({ name, sets, ratio: sets / max }));
  }, [exercises, muscleOf]);

  // --- Bibliothèque -----------------------------------------------------------------------
  const library = useMemo(() => {
    const q = normalizeExercise(searchQuery);
    return exercisesList.filter(
      (e) => MUSCLE_GROUPS.some((g) => g.id === e.category) && (!pickerMuscle || e.category === pickerMuscle) && (!q || normalizeExercise(e.name).includes(q))
    );
  }, [searchQuery, pickerMuscle]);

  // --- Enregistrement ---------------------------------------------------------------------
  const saveWorkout = async (start: boolean) => {
    if (!workoutName.trim()) {
      Alert.alert('Nom manquant', 'Donne un nom à ta séance.');
      return;
    }
    if (exercises.length === 0) {
      Alert.alert('Aucun exercice', 'Ajoute au moins un exercice.');
      return;
    }
    try {
      setIsSaving(true);
      const saved = await saveWorkoutToStorage({
        name: workoutName,
        description: workoutDescription,
        duration: durationMin,
        exercises,
        category: goal.value,
        restTimeBetweenExercises,
      });
      if (start && saved?.id) router.replace(`/workout/${saved.id}`);
      else router.back();
    } catch (error) {
      Alert.alert('Erreur', 'Une erreur est survenue lors de l’enregistrement.');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const connected = device.status === 'connected';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Nouvelle séance</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Nom et description */}
        <View style={styles.field}>
          <Text style={styles.label}>NOM DE LA SÉANCE</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex. Haut du corps"
            placeholderTextColor={colors.textMuted}
            value={workoutName}
            onChangeText={setWorkoutName}
            accessibilityLabel="Nom de la séance"
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Description (facultative)"
            placeholderTextColor={colors.textMuted}
            value={workoutDescription}
            onChangeText={setWorkoutDescription}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Description"
          />
        </View>

        {/* Objectif */}
        <View style={styles.field}>
          <Text style={styles.label}>OBJECTIF</Text>
          <View style={styles.goalGrid}>
            {GOALS.map((g) => {
              const on = g.value === goal.value;
              return (
                <TouchableOpacity
                  key={g.value}
                  style={[styles.goal, on && styles.goalOn]}
                  onPress={() => setGoalValue(g.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.goalLabel, on && styles.goalLabelOn]}>{g.label}</Text>
                  <Text style={[styles.goalSub, on && styles.goalSubOn]}>{g.sub}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.hint}>
            <Info size={18} color={colors.primaryDark} style={{ marginTop: 1 }} />
            <Text style={styles.hintText}>{goal.hint}</Text>
          </View>
          {exercises.length > 0 && differsFromGoal && (
            <TouchableOpacity style={styles.applyButton} onPress={applyGoalToAll} accessibilityRole="button">
              <Text style={styles.applyText}>Appliquer aux exercices : {goal.reps} reps, repos {clock(goal.rest)}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Exercices */}
        <View style={styles.rowBetween}>
          <Text style={styles.label}>EXERCICES</Text>
          {exercises.length > 0 && <Text style={styles.muted}>Touche pour régler</Text>}
        </View>
        <View style={{ gap: 8, marginTop: -8 }}>
          {exercises.map((ex, i) => {
            const open = openId === ex.id;
            const rom = learned.get(normalizeExercise(ex.name));
            return (
              <View key={ex.id} style={[styles.exCard, open && styles.exCardOpen]}>
                <TouchableOpacity
                  style={styles.exHead}
                  onPress={() => setOpenId(open ? null : ex.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                >
                  <View style={[styles.num, open && styles.numOn]}>
                    <Text style={[styles.numText, open && styles.numTextOn]}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.exName}>{ex.name}</Text>
                    <Text style={styles.exMeta}>
                      {ex.sets} × {ex.reps} · {ex.weight ? `${fr(ex.weight)} kg` : 'poids du corps'} · repos {clock(ex.restTime)}
                    </Text>
                  </View>
                  <ChevronDown size={18} color={colors.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
                </TouchableOpacity>

                {open && (
                  <View style={styles.exBody}>
                    <View style={styles.steppers}>
                      <Stepper label="SÉRIES" value={String(ex.sets)} onMinus={() => patch(ex.id, (e) => ({ sets: Math.max(1, e.sets - 1) }))} onPlus={() => patch(ex.id, (e) => ({ sets: e.sets + 1 }))} what="série" />
                      <Stepper label="REPS" value={String(ex.reps)} onMinus={() => patch(ex.id, (e) => ({ reps: Math.max(1, e.reps - 1) }))} onPlus={() => patch(ex.id, (e) => ({ reps: e.reps + 1 }))} what="rep" />
                      <Stepper
                        label="KG"
                        value={fr(ex.weight)}
                        onValuePress={() => openWeightModal(ex)}
                        onMinus={() => patch(ex.id, (e) => ({ weight: Math.max(0, e.weight - 2.5) }))}
                        onPlus={() => patch(ex.id, (e) => ({ weight: e.weight + 2.5 }))}
                        what="2,5 kg"
                      />
                    </View>

                    <View style={styles.optionRow}>
                      <Text style={styles.optionLabel}>Repos</Text>
                      <View style={styles.inlineStepper}>
                        <SmallButton label="−" a11y="15 secondes de repos en moins" onPress={() => patch(ex.id, (e) => ({ restTime: Math.max(0, e.restTime - 15) }))} />
                        <Text style={styles.optionValue}>{clock(ex.restTime)}</Text>
                        <SmallButton label="+" a11y="15 secondes de repos en plus" onPress={() => patch(ex.id, (e) => ({ restTime: e.restTime + 15 }))} />
                      </View>
                    </View>
                    <TouchableOpacity style={styles.optionRow} onPress={() => cycleTempo(ex.id)} accessibilityRole="button" accessibilityLabel="Changer le tempo cible">
                      <Text style={styles.optionLabel}>Tempo</Text>
                      <Text style={styles.optionValue}>{ex.tempo ?? 'Libre'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.optionRow}
                      onPress={() => {
                        setSelectedExerciseForTechnique(ex.id);
                        setShowTechniqueModal(true);
                      }}
                      accessibilityRole="button"
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Zap size={15} color={colors.warning} />
                        <Text style={styles.optionLabel}>Technique</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={styles.optionValue}>{techniqueName(ex)}</Text>
                        <ChevronRight size={16} color={colors.textMuted} />
                      </View>
                    </TouchableOpacity>
                    {ex.linkedExercises && ex.linkedExercises.length > 0 && (
                      <Text style={styles.muted}>Exercices liés : {ex.linkedExercises.map((l) => l.name).join(', ')}</Text>
                    )}

                    <View style={styles.chips}>
                      <View style={styles.chipSoft}><Text style={styles.chipText}>{goal.rir}</Text></View>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.muted}>Amplitude apprise : {rom ? `${Math.round(rom * 100)} cm` : 'à apprendre (2 reps)'}</Text>
                      <TouchableOpacity onPress={() => removeExercise(ex.id)} style={styles.removeButton} accessibilityRole="button" accessibilityLabel={`Retirer ${ex.name}`}>
                        <Text style={styles.removeText}>Retirer</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <TouchableOpacity style={styles.addButton} onPress={() => setPickerOpen(true)} accessibilityRole="button">
          <Plus size={18} color={colors.primaryDark} />
          <Text style={styles.addText}>Ajouter un exercice</Text>
        </TouchableOpacity>

        {/* Boîtier : un plus, jamais obligatoire */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={styles.cardIcon}><Bluetooth size={20} color={colors.primaryDark} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{connected ? 'Boîtier MyRep connecté' : 'Boîtier MyRep (facultatif)'}</Text>
              <Text style={styles.cardSub}>En plus du comptage : qualité de chaque série, fatigue et 1RM estimé, dans le récap.</Text>
            </View>
          </View>
          {!connected && (
            <TouchableOpacity style={styles.cardLink} onPress={() => router.push('/workout/connect-device')} accessibilityRole="button">
              <Text style={styles.cardLinkText}>Connecter le boîtier</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Coach */}
        <TouchableOpacity style={styles.coach} onPress={() => router.push('/workout/ai-coach')} accessibilityRole="button">
          <View style={styles.coachIcon}><Sparkles size={22} color="#C6DBC6" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.coachTitle}>Créer avec le coach</Text>
            <Text style={styles.coachSub}>Objectif, jours dispo, matériel : il construit la séance d’après tes dernières séances.</Text>
          </View>
        </TouchableOpacity>

        {/* Récapitulatif */}
        <View style={styles.card}>
          <View style={styles.summaryRow}>
            <Summary value={String(totalSets)} label="séries" />
            <Summary value={`≈ ${exercises.length ? durationMin : 0} min`} label="durée" />
            <Summary value={`${fr(volumeKg / 1000)} t`} label="volume prévu" />
          </View>
          {perMuscle.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>SÉRIES PAR MUSCLE</Text>
              {perMuscle.map((m) => (
                <View key={m.name} style={styles.muscleRow}>
                  <Text style={styles.muscleName}>{m.name}</Text>
                  <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round(m.ratio * 100)}%` }]} /></View>
                  <Text style={styles.muscleSets}>{m.sets}</Text>
                </View>
              ))}
              <Text style={styles.muted}>Repère hypertrophie : environ 10 à 20 séries par muscle et par semaine.</Text>
            </View>
          )}
        </View>

        {/* Options */}
        <View style={styles.card}>
          <View style={styles.optionRow}>
            <Text style={styles.optionLabel}>Repos entre les exercices</Text>
            <View style={styles.inlineStepper}>
              <SmallButton label="−" a11y="15 secondes en moins" onPress={() => setRestTimeBetweenExercises((r) => Math.max(0, r - 15))} />
              <Text style={styles.optionValue}>{clock(restTimeBetweenExercises)}</Text>
              <SmallButton label="+" a11y="15 secondes en plus" onPress={() => setRestTimeBetweenExercises((r) => r + 15)} />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Barre d'action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.secondary} onPress={() => saveWorkout(false)} disabled={isSaving} accessibilityRole="button">
          <Text style={styles.secondaryText}>Enregistrer</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primary} onPress={() => saveWorkout(true)} disabled={isSaving} accessibilityRole="button">
          {isSaving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.primaryText}>Enregistrer et démarrer</Text>}
        </TouchableOpacity>
      </View>

      {/* Bibliothèque d'exercices */}
      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setPickerOpen(false)} accessibilityLabel="Fermer" />
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <View style={styles.rowBetween}>
              <Text style={styles.sheetTitle}>Ajouter un exercice</Text>
              <TouchableOpacity style={styles.iconButton} onPress={() => setPickerOpen(false)} accessibilityRole="button" accessibilityLabel="Fermer">
                <X size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.search}>
              <Search size={18} color={colors.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher un exercice"
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                accessibilityLabel="Rechercher un exercice"
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {[{ id: null as string | null, name: 'Tous' }, ...MUSCLE_GROUPS].map((m) => {
                const on = pickerMuscle === m.id;
                return (
                  <TouchableOpacity key={m.name} style={[styles.filter, on && styles.filterOn]} onPress={() => setPickerMuscle(m.id)} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <Text style={[styles.filterText, on && styles.filterTextOn]}>{m.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 8, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              {library.map((item) => {
                const added = exercises.some((ex) => ex.name === item.name);
                const rom = learned.get(normalizeExercise(item.name));
                return (
                  <View key={item.id} style={styles.libRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.exName}>{item.name}</Text>
                      <Text style={styles.exMeta}>{muscleName(item.category)} · {rom ? `amplitude apprise ${Math.round(rom * 100)} cm` : 'amplitude à apprendre'}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.libAdd, added && styles.libAdded]}
                      onPress={() => addExercise(item)}
                      accessibilityRole="button"
                      accessibilityLabel={added ? `Ajouter encore ${item.name}` : `Ajouter ${item.name}`}
                    >
                      {added ? <Check size={18} color={colors.primaryDark} /> : <Plus size={18} color="#fff" />}
                    </TouchableOpacity>
                  </View>
                );
              })}
              {library.length === 0 && <Text style={styles.muted}>Aucun exercice ne correspond.</Text>}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Poids exact */}
      <Modal visible={showWeightModal} transparent animationType="fade" onRequestClose={() => setShowWeightModal(false)}>
        <View style={styles.centerOverlay}>
          <View style={styles.weightModal}>
            <Text style={styles.sheetTitle}>Charge (kg)</Text>
            <TextInput style={styles.weightInput} value={weightInput} onChangeText={setWeightInput} keyboardType="decimal-pad" autoFocus selectTextOnFocus accessibilityLabel="Charge en kilos" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={styles.secondary} onPress={() => setShowWeightModal(false)} accessibilityRole="button">
                <Text style={styles.secondaryText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primary} onPress={handleWeightConfirm} accessibilityRole="button">
                <Text style={styles.primaryText}>Valider</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Techniques */}
      <Modal visible={showTechniqueModal} transparent animationType="slide" onRequestClose={() => setShowTechniqueModal(false)}>
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowTechniqueModal(false)} accessibilityLabel="Fermer" />
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <View style={styles.rowBetween}>
              <Text style={styles.sheetTitle}>Choisir une technique</Text>
              <TouchableOpacity style={styles.iconButton} onPress={() => setShowTechniqueModal(false)} accessibilityRole="button" accessibilityLabel="Fermer">
                <X size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8 }}>
              {trainingTechniques.map((technique) => (
                <TouchableOpacity key={technique.id} style={styles.libRow} onPress={() => handleTechniqueSelection(technique.type)} accessibilityRole="button">
                  <View style={[styles.techBadge, { backgroundColor: technique.color }]}><Zap size={16} color="#fff" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exName}>{technique.name}</Text>
                    <Text style={styles.exMeta}>{technique.description}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {selectedExerciseForTechnique && exercises.some((ex) => ex.id === selectedExerciseForTechnique) && (
        <TechniqueConfigModal
          visible={showTechniqueConfigModal}
          techniqueType={configTechniqueType}
          currentParams={exercises.find((ex) => ex.id === selectedExerciseForTechnique)?.techniqueParams}
          currentExercise={exercises.find((ex) => ex.id === selectedExerciseForTechnique)!}
          onSave={handleTechniqueConfigSave}
          onClose={() => setShowTechniqueConfigModal(false)}
        />
      )}
    </SafeAreaView>
  );
}

function Stepper({ label, value, onMinus, onPlus, onValuePress, what }: {
  label: string; value: string; onMinus: () => void; onPlus: () => void; onValuePress?: () => void; what: string;
}) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      {onValuePress ? (
        <TouchableOpacity onPress={onValuePress} accessibilityRole="button" accessibilityLabel={`Saisir la valeur : ${value}`}>
          <Text style={[styles.stepValue, styles.stepValueEditable]}>{value}</Text>
        </TouchableOpacity>
      ) : (
        <Text style={styles.stepValue}>{value}</Text>
      )}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <TouchableOpacity style={styles.stepMinus} onPress={onMinus} accessibilityRole="button" accessibilityLabel={`${what} de moins`}>
          <Text style={styles.stepMinusText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stepPlus} onPress={onPlus} accessibilityRole="button" accessibilityLabel={`${what} de plus`}>
          <Text style={styles.stepPlusText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function SmallButton({ label, onPress, a11y }: { label: string; onPress: () => void; a11y: string }) {
  return (
    <TouchableOpacity style={styles.smallButton} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}>
      <Text style={styles.stepMinusText}>{label}</Text>
    </TouchableOpacity>
  );
}

function Summary({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.title, fontSize: 28, color: colors.text },
  content: { padding: 20, paddingBottom: 130, gap: 16 },
  field: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.primaryDark },
  muted: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 16, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  textArea: { minHeight: 72, paddingTop: 14, fontFamily: fonts.regular, fontSize: 14 },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goal: { width: '48.5%', minHeight: 60, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', gap: 2 },
  goalOn: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  goalLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  goalLabelOn: { color: '#fff' },
  goalSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  goalSubOn: { color: '#C6DBC6' },
  hint: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: colors.primaryTint },
  hintText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: '#2F4A2F' },
  applyButton: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#C6DBC6', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  applyText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primaryDark, textAlign: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  exCard: { borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.surface, overflow: 'hidden' },
  exCardOpen: { borderColor: colors.sage[0] },
  exHead: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  num: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#E8ECE8', alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: colors.primaryDeep },
  numText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
  numTextOn: { color: '#fff' },
  exName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  exMeta: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.textSecondary, marginTop: 2 },
  exBody: { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  steppers: { flexDirection: 'row', gap: 6 },
  stepper: { flex: 1, borderRadius: 12, backgroundColor: colors.background, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', gap: 6 },
  stepLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.5, color: colors.primaryDark },
  stepValue: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  stepValueEditable: { textDecorationLine: 'underline', textDecorationColor: colors.sage[0] },
  stepMinus: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stepPlus: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepMinusText: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryDeep },
  stepPlusText: { fontFamily: fonts.bold, fontSize: 20, color: '#fff' },
  optionRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  optionLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, flexShrink: 1 },
  optionValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.primaryDeep, minWidth: 44, textAlign: 'center' },
  inlineStepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smallButton: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipSoft: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.primaryTint },
  chipText: { fontFamily: fonts.bold, fontSize: 12, color: '#2F4A2F' },
  removeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  removeText: { fontFamily: fonts.bold, fontSize: 13, color: '#9A3412' },
  addButton: { height: 52, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.sage[0], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addText: { fontFamily: fonts.bold, fontSize: 15, color: '#2F4A2F' },
  card: { borderRadius: 20, backgroundColor: colors.surface, padding: 16, gap: 12 },
  cardIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  cardSub: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary, marginTop: 2 },
  cardLink: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#C6DBC6', alignItems: 'center', justifyContent: 'center' },
  cardLinkText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primaryDark },
  coach: { borderRadius: 20, backgroundColor: colors.primaryDeep, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center' },
  coachIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(139,173,139,0.2)', alignItems: 'center', justifyContent: 'center' },
  coachTitle: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  coachSub: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: '#C6DBC6', marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryValue: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryDeep },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { width: 86, fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  bar: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#E8ECE8', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  muscleSets: { width: 24, textAlign: 'right', fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDeep },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  secondary: { flex: 1, height: 52, borderRadius: 14, borderWidth: 1, borderColor: '#C6DBC6', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primaryDeep },
  primary: { flex: 1.4, height: 52, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(25,45,25,0.45)' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, gap: 12 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#C6CCC6' },
  sheetTitle: { fontFamily: fonts.title, fontSize: 24, color: colors.text },
  search: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  filter: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.surface, justifyContent: 'center' },
  filterOn: { backgroundColor: colors.primaryDeep },
  filterText: { fontFamily: fonts.bold, fontSize: 13, color: '#2F4A2F' },
  filterTextOn: { color: '#fff' },
  libRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 14, paddingRight: 10, borderRadius: 16, backgroundColor: colors.surface },
  libAdd: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  libAdded: { backgroundColor: '#E8ECE8' },
  techBadge: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  centerOverlay: { flex: 1, backgroundColor: 'rgba(25,45,25,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  weightModal: { width: '100%', maxWidth: 360, borderRadius: 20, backgroundColor: colors.background, padding: 20, gap: 14 },
  weightInput: { height: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 16, fontFamily: fonts.bold, fontSize: 22, color: colors.text, textAlign: 'center' },
});
