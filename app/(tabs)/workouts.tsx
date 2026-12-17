/**
 * Séances (refonte) : trois onglets.
 * - Programmes : programme(s) en cours, avancement par semaine, séances faites / à venir,
 *   et création d'un nouveau programme avec le coach ;
 * - Mes séances : tes séances, filtrables par catégorie, à lancer, archiver ou créer ;
 * - Exercices : chaque exercice avec son amplitude apprise par le boîtier et son 1RM estimé.
 */
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Archive, Bluetooth, Plus, Search, Sparkles, Trash2 } from 'lucide-react-native';
import { colors, fonts } from '@/constants/theme';
import {
  archiveWorkout,
  deleteProgram,
  getAllWorkouts,
  getProgramNames,
  getWorkoutHistory,
  type WorkoutHistory,
  type WorkoutWithExercises,
} from '@/components/WorkoutStorage';
import { programProgress, type ProgramProgress } from '@/components/programPlan';
import { estimateOneRm, normalizeExercise, velocityPoints } from '@/components/velocityProfile';
import { DeviceManager } from '@/components/device/DeviceManager';
import { WorkoutRow } from '@/components/home/HomeInsights';
import { Card, HeroCard, IconButton, Screen, ScreenTitle, Segmented, ui } from '@/components/ui/kit';

type Tab = 'programs' | 'workouts' | 'exercises';
const CATEGORIES = ['Force', 'Masse', 'Tonicité', 'Endurance', 'Explosivité'];

export default function WorkoutsScreen() {
  const [tab, setTab] = useState<Tab>('programs');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutWithExercises[]>([]);
  const [history, setHistory] = useState<WorkoutHistory[]>([]);
  const [programs, setPrograms] = useState<ProgramProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [tabChosen, setTabChosen] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [saved, hist, names] = await Promise.all([getAllWorkouts(), getWorkoutHistory(), getProgramNames()]);
      setWorkouts(saved);
      setHistory(hist);
      const progs = programProgress(saved, hist, names);
      setPrograms(progs);
      // Sans programme, on ouvre directement sur « Mes séances ».
      if (!tabChosen && progs.length === 0) setTab('workouts');
    } catch (error) {
      console.error('Erreur lors du chargement des séances :', error);
    } finally {
      setLoading(false);
    }
  }, [tabChosen]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const q = query.trim().toLowerCase();
  const matches = (text: string | null | undefined) => !q || (text ?? '').toLowerCase().includes(q);

  const mine = workouts.filter(
    (w) => (q ? true : !w.programId) && (!category || w.category === category) && (matches(w.name) || matches(w.description)),
  );

  const exercises = useMemo(() => {
    const points = velocityPoints(history);
    const learned = new Map(DeviceManager.learnedAmplitudes().map((a) => [normalizeExercise(a.exercise), a.romM]));
    const names = new Map<string, string>();
    for (const w of workouts) for (const e of w.exercises ?? []) names.set(normalizeExercise(e.name), e.name);
    for (const h of history) for (const e of h.exercises ?? []) names.set(normalizeExercise(e.name), e.name);
    return [...names.entries()]
      .map(([key, name]) => {
        const lastSet = history.flatMap((h) => h.exercises.filter((e) => normalizeExercise(e.name) === key)).find(Boolean);
        return {
          key,
          name,
          romM: learned.get(key) ?? null,
          oneRm: estimateOneRm(points, name)?.kg ?? null,
          lastWeight: lastSet?.weight ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [workouts, history]);

  const archive = (w: WorkoutWithExercises) =>
    Alert.alert('Archiver la séance', `Archiver « ${w.name} » ? Elle quitte la liste mais reste dans ton historique et tes statistiques.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Archiver',
        onPress: async () => {
          const ok = await archiveWorkout(w.id).catch(() => false);
          if (!ok) return Alert.alert('Erreur', "La séance n'a pas pu être archivée.");
          setWorkouts((prev) => prev.filter((x) => x.id !== w.id));
        },
      },
    ]);

  const removeProgram = (p: ProgramProgress) =>
    Alert.alert('Supprimer le programme', `Supprimer « ${p.name} » et ses ${p.total} séances ? Ton historique est conservé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProgram(p.programId);
            load();
          } catch {
            Alert.alert('Erreur', "Le programme n'a pas pu être supprimé.");
          }
        },
      },
    ]);

  return (
    <Screen refreshing={loading && workouts.length > 0} onRefresh={load}>
      <ScreenTitle
        title="Séances"
        right={
          <View style={ui.row}>
            <IconButton label="Rechercher" onPress={() => setSearching((s) => !s)}>
              <Search size={20} color={colors.text} />
            </IconButton>
            <IconButton label="Boîtier MyRep" onPress={() => router.push('/workout/connect-device')}>
              <Bluetooth size={20} color={colors.text} />
            </IconButton>
            <TouchableOpacity style={styles.create} onPress={() => router.push('/workout/create')} accessibilityRole="button" accessibilityLabel="Créer une séance">
              <Plus size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        }
      />

      {searching || q ? (
        <View style={styles.search}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher une séance ou un exercice"
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
            autoFocus
          />
        </View>
      ) : null}

      <Segmented<Tab>
        value={tab}
        onChange={(t) => {
          setTab(t);
          setTabChosen(true);
        }}
        options={[
          { value: 'programs', label: 'Programmes' },
          { value: 'workouts', label: 'Mes séances' },
          { value: 'exercises', label: 'Exercices' },
        ]}
      />

      {loading && workouts.length === 0 ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : null}

      {tab === 'programs' ? (
        <Animated.View entering={FadeInDown.springify()} style={styles.stack}>
          {programs.filter((p) => matches(p.name)).map((p) => (
            <ProgramCard key={p.programId} program={p} onDelete={() => removeProgram(p)} />
          ))}
          <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/workout/ai-coach')} accessibilityRole="button">
            <HeroCard style={styles.coach}>
              <View style={styles.coachIcon}>
                <Sparkles size={24} color={colors.sage[2]} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.coachTitle}>{programs.length ? 'Nouveau programme avec le coach' : 'Ton premier programme'}</Text>
                <Text style={ui.heroText}>Objectif, jours dispo, matériel : il construit tes semaines, charges comprises.</Text>
              </View>
            </HeroCard>
          </TouchableOpacity>
        </Animated.View>
      ) : null}

      {tab === 'workouts' ? (
        <Animated.View entering={FadeInDown.springify()} style={styles.stack}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {[null, ...CATEGORIES].map((c) => {
              const on = c === category;
              return (
                <TouchableOpacity key={c ?? 'all'} onPress={() => setCategory(c)} style={[ui.chip, on && ui.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <Text style={[ui.chipText, on && ui.chipTextOn]}>{c ?? 'Toutes'}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {mine.map((w) => (
            <WorkoutRow
              key={w.id}
              workout={w}
              meta={`${w.category} · ${w.exercises.length} exercice${w.exercises.length > 1 ? 's' : ''}${w.duration_minutes ? ` · ${w.duration_minutes} min` : ''}`}
              right={
                <TouchableOpacity onPress={() => archive(w)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Archiver ${w.name}`}>
                  <Archive size={18} color={colors.textMuted} />
                </TouchableOpacity>
              }
            />
          ))}
          {!loading && mine.length === 0 ? (
            <Text style={ui.muted}>{q || category ? 'Aucune séance ne correspond.' : 'Aucune séance pour l’instant.'}</Text>
          ) : null}
          <TouchableOpacity style={styles.dashed} onPress={() => router.push('/workout/create')} accessibilityRole="button">
            <Plus size={18} color={colors.primaryDark} />
            <Text style={styles.dashedText}>Créer une séance</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}

      {tab === 'exercises' ? (
        <Animated.View entering={FadeInDown.springify()} style={styles.stack}>
          {exercises.filter((e) => matches(e.name)).map((e) => (
            <Card key={e.key} style={styles.exercise}>
              <View style={styles.flex}>
                <Text style={[ui.cardTitle, { fontSize: 15 }]} numberOfLines={1}>{e.name}</Text>
                <Text style={ui.muted} numberOfLines={1}>
                  {e.romM ? `amplitude apprise ${Math.round(e.romM * 100)} cm` : 'amplitude pas encore apprise'}
                  {e.lastWeight ? ` · dernière charge ${e.lastWeight} kg` : ''}
                </Text>
              </View>
              <View style={styles.oneRm}>
                <Text style={styles.oneRmValue}>{e.oneRm ? `${Math.round(e.oneRm)} kg` : '–'}</Text>
                <Text style={ui.muted}>1RM estimé</Text>
              </View>
            </Card>
          ))}
          {!loading && exercises.length === 0 ? <Text style={ui.muted}>Tes exercices apparaîtront ici dès ta première séance.</Text> : null}
        </Animated.View>
      ) : null}
    </Screen>
  );
}

function ProgramCard({ program, onDelete }: { program: ProgramProgress; onDelete: () => void }) {
  const percent = program.total ? Math.round((program.done / program.total) * 100) : 0;
  const currentWeek = program.next?.programWeek ?? program.weeks;
  const weeks = Array.from({ length: program.weeks }, (_, i) => {
    const n = i + 1;
    const inWeek = program.sessions.filter((s) => (s.workout.programWeek ?? 1) === n);
    const done = inWeek.length > 0 && inWeek.every((s) => s.done);
    return { n, done, current: n === currentWeek && !done };
  });
  const thisWeek = program.sessions.filter((s) => (s.workout.programWeek ?? 1) === currentWeek);

  return (
    <Card>
      <View style={ui.rowBetween}>
        <View style={styles.flex}>
          <Text style={[ui.kicker, { color: colors.primaryDark }]}>{program.next ? 'EN COURS' : 'TERMINÉ'}</Text>
          <Text style={styles.programName} numberOfLines={2}>{program.name}</Text>
        </View>
        <Text style={styles.percent}>{percent} %</Text>
        <TouchableOpacity onPress={onDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel="Supprimer le programme">
          <Trash2 size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.weeks}>
        {weeks.map((w) => (
          <View key={w.n} style={styles.week}>
            <View style={[styles.weekBar, w.done && styles.weekDone, w.current && styles.weekCurrent]} />
            <Text style={[styles.weekLabel, w.current && styles.weekLabelCurrent]}>S{w.n}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        {thisWeek.map(({ workout, done }) => {
          const isNext = program.next?.id === workout.id;
          return (
            <TouchableOpacity
              key={workout.id}
              onPress={() => router.push(`/workout/${workout.id}`)}
              style={[styles.session, isNext && styles.sessionNext]}
              accessibilityRole="button"
            >
              <View style={[styles.dayChip, done && styles.dayChipDone, isNext && styles.dayChipNext]}>
                <Text style={[styles.dayChipText, (done || isNext) && { color: '#fff' }]}>J{workout.programDay ?? '·'}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={[ui.cardTitle, { fontSize: 15 }]} numberOfLines={1}>{workout.name}</Text>
                <Text style={ui.muted} numberOfLines={1}>{workout.exercises.map((e) => e.name).slice(0, 3).join(', ')}</Text>
              </View>
              <Text style={[styles.state, done && { color: colors.primaryDark }, isNext && { color: colors.primaryDeep }]}>
                {done ? 'Fait' : isNext ? 'À faire' : 'Ensuite'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {program.next ? (
        <TouchableOpacity style={ui.primaryButton} onPress={() => router.push(`/workout/${program.next!.id}`)} accessibilityRole="button">
          <Text style={ui.primaryButtonText} numberOfLines={1}>Démarrer · {program.next.name}</Text>
        </TouchableOpacity>
      ) : (
        <Text style={ui.muted}>Programme terminé, bravo ! Demande la suite au coach.</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 12 },
  create: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 14, paddingHorizontal: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  chips: { gap: 8 },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  coachIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(139,173,139,0.2)', alignItems: 'center', justifyContent: 'center' },
  coachTitle: { fontFamily: fonts.bold, fontSize: 16, color: '#fff', marginBottom: 2 },
  dashed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.sage[0] },
  dashedText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primaryDark },
  programName: { fontFamily: fonts.title, fontSize: 24, color: colors.text, marginTop: 4 },
  percent: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
  weeks: { flexDirection: 'row', gap: 6 },
  week: { flex: 1, alignItems: 'center', gap: 4 },
  weekBar: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: '#E8ECE8' },
  weekDone: { backgroundColor: colors.primary },
  weekCurrent: { backgroundColor: colors.sage[1] },
  weekLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  weekLabelCurrent: { color: colors.primaryDeep },
  session: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.surfaceMuted },
  sessionNext: { backgroundColor: colors.primaryTint },
  dayChip: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#E8ECE8', alignItems: 'center', justifyContent: 'center' },
  dayChipDone: { backgroundColor: colors.primary },
  dayChipNext: { backgroundColor: colors.primaryDeep },
  dayChipText: { fontFamily: fonts.bold, fontSize: 12, color: colors.primaryDark },
  state: { fontFamily: fonts.bold, fontSize: 12, color: colors.textSecondary },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  oneRm: { alignItems: 'flex-end' },
  oneRmValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
});

