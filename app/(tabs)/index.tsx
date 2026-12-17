/**
 * Accueil (refonte) : séance du jour + forme mesurée, chiffres de la semaine, ta semaine,
 * prochain trophée, progression de force mesurée par le boîtier, et tes séances.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { colors, fonts, radius } from '@/constants/theme';
import * as WorkoutStorage from '@/components/WorkoutStorage';
import { getCurrentUser } from '@/components/SupabaseAuthService';
import { getProfile } from '@/components/SupabaseProfileService';
import { currentDayStreak, currentWeekByDay, currentWeekVolume } from '@/components/WorkoutMetrics';
import { computeTrophies } from '@/components/TrophySystem';
import { programProgress } from '@/components/programPlan';
import { lastSessionReadiness, measuredExercises, strengthTrend, velocityPoints } from '@/components/velocityProfile';
import { useDevice } from '@/components/device/DeviceManager';
import { CoachCard, NextTrophyCard, TodayHero, WeekCard, WorkoutRow } from '@/components/home/HomeInsights';
import { Screen, SectionHeader, Tile, ui } from '@/components/ui/kit';

const fmtTons = (kg: number) => (kg / 1000).toFixed(1).replace('.', ',');

export default function HomeScreen() {
  const [userName, setUserName] = useState('');
  const [history, setHistory] = useState<WorkoutStorage.WorkoutHistory[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutStorage.WorkoutWithExercises[]>([]);
  const [programNames, setProgramNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const device = useDevice();

  useEffect(() => {
    (async () => {
      try {
        const user = await getCurrentUser();
        const profile = user ? await getProfile(user.id) : null;
        setUserName(profile?.full_name?.split(' ')[0] || 'Athlète');
      } catch {
        setUserName('Athlète');
      }
    })();
  }, []);

  // Horloge rafraîchie toutes les minutes : salutation et date en sont dérivées.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const hour = now.getHours();
  const greeting = hour < 6 ? 'Bonsoir' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  const date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [all, hist, names] = await Promise.all([
        WorkoutStorage.getAllWorkouts(),
        WorkoutStorage.getWorkoutHistory(),
        WorkoutStorage.getProgramNames().catch(() => ({})),
      ]);
      setWorkouts(all.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()));
      setHistory(hist);
      setProgramNames(names);
    } catch (error) {
      console.error("Erreur lors du chargement de l'accueil :", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const data = useMemo(() => {
    const points = velocityPoints(history);
    const program = programProgress(workouts, history, programNames).find((p) => p.next) ?? null;
    const lastId = history[0]?.sourceWorkoutId;
    const fallback = workouts.find((w) => w.id === lastId) ?? workouts.find((w) => !w.programId) ?? null;
    const trends = measuredExercises(points)
      .map((name) => ({ name, trend: strengthTrend(points, name) }))
      .filter((t): t is { name: string; trend: NonNullable<ReturnType<typeof strengthTrend>> } => !!t.trend && t.trend.gainPercent !== null)
      .sort((a, b) => (b.trend.gainPercent ?? 0) - (a.trend.gainPercent ?? 0));
    const byDay = currentWeekByDay(history, now);
    return {
      program,
      fallback,
      readiness: lastSessionReadiness(points),
      best: trends[0] ?? null,
      nextTrophy: computeTrophies(history).filter((t) => !t.isUnlocked).sort((a, b) => b.progress - a.progress)[0] ?? null,
      byDay,
      weekSessions: byDay.reduce((s, n) => s + n, 0),
      weekVolume: currentWeekVolume(history, now),
      streak: currentDayStreak(history, now),
      mine: workouts.filter((w) => !w.programId).slice(0, 3),
    };
  }, [history, workouts, programNames, now]);

  const connected = device.status === 'connected' ? device.device : null;
  const today = (now.getDay() + 6) % 7;

  return (
    <Screen refreshing={loading && history.length > 0} onRefresh={load}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.date}>{date}</Text>
          <Text style={styles.hello} numberOfLines={1}>{greeting}, {userName}</Text>
        </View>
        <TouchableOpacity
          style={styles.deviceChip}
          onPress={() => router.push('/workout/connect-device')}
          accessibilityRole="button"
          accessibilityLabel="Mon boîtier"
        >
          <View style={[styles.dot, { backgroundColor: connected ? colors.success : colors.borderStrong }]} />
          <Text style={styles.deviceText}>
            {connected ? (connected.batteryPercent !== null ? `Boîtier ${connected.batteryPercent} %` : 'Boîtier') : 'Connecter'}
          </Text>
        </TouchableOpacity>
      </View>

      <Animated.View entering={FadeInDown.delay(60).springify()}>
        <TodayHero program={data.program} fallback={data.fallback} readiness={data.readiness} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(110).springify()} style={ui.tiles}>
        <Tile value={data.weekSessions} label={data.weekSessions > 1 ? 'séances cette semaine' : 'séance cette semaine'} />
        <Tile value={fmtTons(data.weekVolume)} unit=" t" label="soulevées cette semaine" />
        <Tile value={data.streak} unit=" j" label="série en cours" />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).springify()}>
        <WeekCard byDay={data.byDay} today={today} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(190).springify()}>
        <NextTrophyCard trophy={data.nextTrophy} />
      </Animated.View>

      {data.best ? (
        <Animated.View entering={FadeInDown.delay(230).springify()}>
          <CoachCard exercise={data.best.name} trend={data.best.trend} />
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(260).springify()} style={{ gap: 10 }}>
        <SectionHeader title="Mes séances" action="Voir tout" onAction={() => router.push('/workouts')} />
        {!loading && data.mine.length === 0 ? (
          <Text style={ui.muted}>Aucune séance enregistrée : crée-en une depuis l’onglet Exercices.</Text>
        ) : (
          data.mine.map((w) => <WorkoutRow key={w.id} workout={w} />)
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  date: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, textTransform: 'capitalize' },
  hello: { fontFamily: fonts.title, fontSize: 30, color: colors.text, marginTop: 2 },
  deviceChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12,
    borderRadius: radius.pill, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.borderStrong,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  deviceText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primaryDark },
});
