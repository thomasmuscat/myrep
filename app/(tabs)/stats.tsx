/**
 * Progrès (refonte) : ta force à charge égale (boîtier), le calendrier du mois, tes records
 * récents, puis l'historique de tes séances par période (avec suppression).
 */
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, Clock, Dumbbell, Activity, Trash2 } from 'lucide-react-native';
import { colors, fonts } from '@/constants/theme';
import { deleteHistoryEntry, getWorkoutHistory, type WorkoutHistory } from '@/components/WorkoutStorage';
import { exerciseReps, exerciseSets, summarizeHistory } from '@/components/WorkoutMetrics';
import { StrengthCard } from '@/components/progress/VelocityCards';
import { monthGrid, recentRecords, type RecordKind } from '@/components/progress/records';
import { Card, Screen, ScreenTitle, Segmented, Tile, ui } from '@/components/ui/kit';

type Period = 'week' | 'month' | 'year' | 'all';

const RECORD_STYLE: Record<RecordKind, { bg: string; fg: string }> = {
  RECORD: { bg: '#FFF6D6', fg: '#8A6500' },
  VITESSE: { bg: colors.primaryTint, fg: colors.primaryDark },
  PROPRE: { bg: colors.primaryTint, fg: colors.primaryDark },
};

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });

export default function ProgressScreen() {
  const [history, setHistory] = useState<WorkoutHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('month');
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const h = await getWorkoutHistory();
      setHistory(h.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    } catch (error) {
      console.error("Erreur lors du chargement de l'historique :", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const now = new Date();
    let start: Date | null = null;
    if (period === 'week') {
      start = new Date(now);
      start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      start.setHours(0, 0, 0, 0);
    } else if (period === 'month') start = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (period === 'year') start = new Date(now.getFullYear(), 0, 1);
    return start ? history.filter((h) => new Date(h.date) >= start!) : history;
  }, [history, period]);

  const summary = summarizeHistory(filtered);
  const grid = useMemo(() => monthGrid(history, cursor.year, cursor.month), [history, cursor]);
  const records = useMemo(() => recentRecords(history), [history]);
  const monthName = new Date(cursor.year, cursor.month, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const today = new Date();

  const shiftMonth = (delta: number) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const remove = (id: string) =>
    Alert.alert("Supprimer de l'historique", 'Supprimer cette séance de ton historique ? Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          const ok = await deleteHistoryEntry(id).catch(() => false);
          if (!ok) return Alert.alert('Suppression impossible', "Cette séance n'a pas pu être supprimée. Réessaie plus tard.");
          setHistory((prev) => prev.filter((h) => h.id !== id));
        },
      },
    ]);

  return (
    <Screen refreshing={loading && history.length > 0} onRefresh={load}>
      <ScreenTitle title="Progrès" />

      <Animated.View entering={FadeInDown.delay(40).springify()}>
        <StrengthCard history={history} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(90).springify()}>
        <Card>
          <View style={ui.rowBetween}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Mois précédent">
              <ChevronLeft size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={[ui.cardTitle, styles.capitalize]}>{monthName}</Text>
            <TouchableOpacity onPress={() => shiftMonth(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Mois suivant">
              <ChevronRight size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.weekHead}>
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <Text key={i} style={styles.weekHeadText}>{d}</Text>)}
          </View>
          <View style={styles.grid}>
            {grid.cells.map((c, i) => {
              const isToday = !!c && c.day === today.getDate() && cursor.month === today.getMonth() && cursor.year === today.getFullYear();
              return (
                <View key={i} style={styles.cellWrap}>
                  {c ? (
                    <View style={[styles.cell, c.level === 1 && styles.cellLight, c.level === 2 && styles.cellHeavy, isToday && styles.cellToday]}>
                      <Text style={[styles.cellText, c.level === 2 && { color: '#fff' }]}>{c.day}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          <View style={ui.rowBetween}>
            <View style={ui.row}>
              <View style={[styles.legend, styles.cellLight]} /><Text style={ui.muted}>légère</Text>
              <View style={[styles.legend, styles.cellHeavy]} /><Text style={ui.muted}>lourde</Text>
            </View>
            <Text style={ui.muted}>{grid.sessions} jour{grid.sessions > 1 ? 's' : ''} d’entraînement</Text>
          </View>
        </Card>
      </Animated.View>

      {records.length ? (
        <Animated.View entering={FadeInDown.delay(130).springify()}>
          <Card>
            <Text style={ui.cardTitle}>Records récents</Text>
            {records.map((r, i) => (
              <View key={i} style={ui.row}>
                <Text style={[styles.badge, { backgroundColor: RECORD_STYLE[r.kind].bg, color: RECORD_STYLE[r.kind].fg }]}>{r.kind}</Text>
                <Text style={[ui.body, styles.flex]} numberOfLines={1}>
                  <Text style={{ fontFamily: fonts.bold }}>{r.exercise}</Text> · {r.detail}
                </Text>
                <Text style={ui.muted}>{dayLabel(r.date)}</Text>
              </View>
            ))}
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(170).springify()} style={{ gap: 12 }}>
        <Text style={styles.section}>Historique</Text>
        <Segmented<Period>
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: 'Semaine' },
            { value: 'month', label: 'Mois' },
            { value: 'year', label: 'Année' },
            { value: 'all', label: 'Tout' },
          ]}
        />
        <View style={ui.tiles}>
          <Tile value={summary.workouts} label={summary.workouts > 1 ? 'séances' : 'séance'} />
          <Tile value={summary.reps} label="répétitions" />
          <Tile value={summary.minutes} unit=" min" label="d’entraînement" />
        </View>

        {loading && history.length === 0 ? <ActivityIndicator color={colors.primary} /> : null}
        {!loading && filtered.length === 0 ? <Text style={ui.muted}>Aucune séance sur cette période.</Text> : null}

        {filtered.map((h) => (
          <Card key={h.id}>
            <View style={ui.rowBetween}>
              <Text style={[ui.cardTitle, styles.flex]} numberOfLines={1}>{h.workoutName}</Text>
              <Text style={ui.muted}>{new Date(h.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
            </View>
            <View style={ui.row}>
              <View style={styles.meta}><Clock size={14} color={colors.textMuted} /><Text style={ui.muted}>{h.duration} min</Text></View>
              <View style={styles.meta}><Dumbbell size={14} color={colors.textMuted} /><Text style={ui.muted}>{h.exercises.length} exercices</Text></View>
              <View style={styles.meta}><Activity size={14} color={colors.textMuted} /><Text style={ui.muted}>{h.exercises.reduce((t, ex) => t + exerciseReps(ex), 0)} reps</Text></View>
            </View>
            {h.exercises.slice(0, 3).map((ex, i) => (
              <Text key={i} style={ui.muted} numberOfLines={1}>
                • {ex.name} : {ex.performed_sets?.length
                  ? ex.performed_sets.map((s) => (s.weight > 0 ? `${s.reps}×${s.weight} kg` : `${s.reps}`)).join(' · ')
                  : `${exerciseSets(ex)} × ${ex.reps}${ex.weight > 0 ? ` (${ex.weight} kg)` : ''}`}
              </Text>
            ))}
            {h.exercises.length > 3 ? <Text style={ui.muted}>+{h.exercises.length - 3} autres exercices</Text> : null}
            <View style={ui.rowBetween}>
              <Text style={[ui.link, { fontSize: 12 }]}>{h.category}</Text>
              <TouchableOpacity onPress={() => remove(h.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Supprimer de l'historique">
                <Trash2 size={16} color={colors.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  capitalize: { textTransform: 'capitalize' },
  section: { fontFamily: fonts.title, fontSize: 20, color: colors.text, marginTop: 4 },
  weekHead: { flexDirection: 'row' },
  weekHeadText: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrap: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  cell: { flex: 1, borderRadius: 8, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  cellLight: { backgroundColor: colors.sage[2] },
  cellHeavy: { backgroundColor: colors.primary },
  cellToday: { borderWidth: 2, borderColor: colors.primaryDeep },
  cellText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.text },
  legend: { width: 10, height: 10, borderRadius: 3 },
  badge: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.5, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
