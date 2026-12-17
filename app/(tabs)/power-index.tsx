/**
 * Power Index (refonte) : score MPI et tendance, 1RM estimé sans test de max (boîtier),
 * trophées, classement, évolution et exercices les plus performants.
 */
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { ChevronRight, Info, Trophy, Users } from 'lucide-react-native';
import { colors, fonts } from '@/constants/theme';
import { getWorkoutHistory, type WorkoutHistory } from '@/components/WorkoutStorage';
import { getCurrentUser } from '@/components/SupabaseAuthService';
import {
  getExerciseBenchmarks,
  getMPIHistory,
  getUserMPIProfile,
  getUserRank,
  type MPIExerciseBenchmark,
  type MPIUserProfile,
} from '@/components/MPICalculationService';
import { computeTrophies } from '@/components/TrophySystem';
import { OneRmCard } from '@/components/progress/VelocityCards';
import { Card, HeroCard, Screen, ScreenTitle, Tile, ui } from '@/components/ui/kit';

const fr = (n: number | null | undefined, digits = 2) => (n ?? 0).toFixed(digits).replace('.', ',');

const PROFILE_LABEL: Record<string, string> = {
  explosive: 'Explosif',
  strength: 'Force',
  endurance: 'Endurance',
  balanced: 'Équilibré',
};

const TREND: Record<string, { label: string; color: string }> = {
  improving: { label: 'en hausse', color: colors.primaryDark },
  declining: { label: 'en baisse', color: '#C2410C' },
  stable: { label: 'stable', color: colors.textSecondary },
};

export default function PowerIndexScreen() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<MPIUserProfile | null>(null);
  const [mpiHistory, setMpiHistory] = useState<{ date: string; mpiBasic: number }[]>([]);
  const [benchmarks, setBenchmarks] = useState<MPIExerciseBenchmark[]>([]);
  const [rank, setRank] = useState<{ rank: number; totalUsers: number; percentile: number } | null>(null);
  const [history, setHistory] = useState<WorkoutHistory[]>([]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      getWorkoutHistory().then(setHistory).catch(() => {});
      const user = await getCurrentUser();
      if (!user) return;
      const [p, h, b, r] = await Promise.all([
        getUserMPIProfile(user.id),
        getMPIHistory(user.id, 30),
        getExerciseBenchmarks(user.id),
        getUserRank(user.id, 'all_time', 'overall'),
      ]);
      setProfile(p);
      setMpiHistory(h);
      setBenchmarks(b.slice(0, 5));
      setRank(r);
    } catch (error) {
      console.error('Erreur lors du chargement du MPI :', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const trophies = useMemo(() => {
    const all = computeTrophies(history);
    const unlocked = all.filter((t) => t.isUnlocked).length;
    const next = all.filter((t) => !t.isUnlocked).sort((a, b) => b.progress - a.progress)[0] ?? null;
    return { unlocked, total: all.length, next };
  }, [history]);

  const current = profile?.currentMpiRating ?? 0;
  const delta = profile?.avgMpi30days ? current - profile.avgMpi30days : null;
  const spark = useMemo(() => {
    const values = mpiHistory.map((h) => h.mpiBasic);
    if (values.length < 2) return null;
    const min = Math.min(...values), max = Math.max(...values);
    const pts = values.map((v, i) => ({
      x: 4 + (i / (values.length - 1)) * 292,
      y: 46 - ((v - min) / Math.max(0.0001, max - min)) * 40,
    }));
    return { line: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), last: pts[pts.length - 1] };
  }, [mpiHistory]);

  return (
    <Screen refreshing={loading && !!profile} onRefresh={load}>
      <ScreenTitle title="Power Index" />

      <Animated.View entering={FadeInDown.delay(40).springify()}>
        <HeroCard>
          <View style={ui.rowBetween}>
            <View>
              <Text style={ui.kicker}>MPI ACTUEL</Text>
              {loading && !profile ? (
                <ActivityIndicator color="#fff" style={{ marginTop: 16, alignSelf: 'flex-start' }} />
              ) : (
                <Text style={styles.score}>{fr(current)}</Text>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              {delta !== null ? (
                <Text style={[styles.delta, { color: delta >= 0 ? '#7FD99A' : '#FFB4A8' }]}>
                  {delta >= 0 ? '+' : ''}{fr(delta)}
                </Text>
              ) : null}
              <Text style={ui.heroText}>{delta !== null ? 'vs moyenne 30 j' : 'profil'}</Text>
              <Text style={styles.profile}>{PROFILE_LABEL[profile?.athleteProfile ?? ''] ?? 'À découvrir'}</Text>
            </View>
          </View>
          {spark ? (
            <Svg width={300} height={52} accessibilityLabel="Évolution du MPI sur 30 jours">
              <Polyline points={spark.line} fill="none" stroke={colors.sage[0]} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              <Circle cx={spark.last.x} cy={spark.last.y} r={5} fill="#fff" />
            </Svg>
          ) : (
            <Text style={ui.heroText}>Ton MPI se calcule à chaque séance enregistrée : son évolution s’affichera ici.</Text>
          )}
          <View style={ui.tiles}>
            <Tile dark value={rank ? `Top ${Math.max(1, 100 - rank.percentile)} %` : '–'} label={rank ? `#${rank.rank} sur ${rank.totalUsers}` : 'classement'} />
            <Tile dark value={fr(profile?.peakMpiBasic)} label="record" />
            <Tile dark value={fr(profile?.avgMpi7days)} label="moyenne 7 j" />
          </View>
        </HeroCard>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(90).springify()}>
        <OneRmCard history={history} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(130).springify()}>
        <Card onPress={() => router.push('/trophies')} style={styles.rowCard}>
          <View style={styles.trophyIcon}>
            <Trophy size={26} color="#B8860B" />
          </View>
          <View style={styles.flex}>
            <Text style={ui.cardTitle}>Mes trophées</Text>
            <Text style={ui.muted} numberOfLines={1}>
              {trophies.unlocked} sur {trophies.total} débloqués{trophies.next ? ` · prochain : ${trophies.next.name}` : ''}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Card>
      </Animated.View>

      {rank ? (
        <Animated.View entering={FadeInDown.delay(160).springify()}>
          <Card onPress={() => router.push('/rankings/mpi')} style={styles.rowCard}>
            <View style={[styles.trophyIcon, { backgroundColor: colors.primaryTint }]}>
              <Users size={24} color={colors.primaryDark} />
            </View>
            <View style={styles.flex}>
              <Text style={ui.cardTitle}>Classement général</Text>
              <Text style={ui.muted}>#{rank.rank} sur {rank.totalUsers} · top {Math.max(1, 100 - rank.percentile)} %</Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(190).springify()}>
        <Card>
          <Text style={ui.cardTitle}>Tes meilleurs exercices</Text>
          {benchmarks.length === 0 ? (
            <Text style={ui.muted}>Aucun exercice encore : fais une séance pour générer tes données MPI.</Text>
          ) : (
            benchmarks.map((b) => {
              const t = TREND[b.trend7days ?? 'stable'] ?? TREND.stable;
              return (
                <View key={b.exerciseName} style={styles.bench}>
                  <View style={ui.rowBetween}>
                    <Text style={[ui.body, styles.flex, { fontFamily: fonts.bold }]} numberOfLines={1}>{b.exerciseName}</Text>
                    <Text style={[styles.trend, { color: t.color }]}>{t.label}</Text>
                  </View>
                  <View style={ui.row}>
                    <Text style={ui.muted}>actuel <Text style={styles.value}>{fr(b.currentMpi)}</Text></Text>
                    <Text style={ui.muted}>record <Text style={styles.value}>{fr(b.bestMpi)}</Text></Text>
                    <Text style={ui.muted}>{b.sessionsCount} séance{b.sessionsCount > 1 ? 's' : ''}</Text>
                  </View>
                  {b.stagnationAlert || b.deloadRecommended ? (
                    <Text style={styles.alert}>
                      {b.deloadRecommended ? 'Semaine plus légère recommandée' : 'Plateau détecté'}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
        </Card>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(220).springify()}>
        <Card tint>
          <View style={ui.row}>
            <Info size={16} color={colors.primaryDark} />
            <Text style={[ui.cardTitle, { fontSize: 15 }]}>Comment fonctionne le MPI ?</Text>
          </View>
          <Text style={ui.body}>
            Le MyRep Power Index combine la charge, la vitesse d’exécution, la qualité d’amplitude et la régularité,
            rapportées à ton poids : un score de performance comparable d’une séance et d’une personne à l’autre.
          </Text>
        </Card>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  score: { fontFamily: fonts.bold, fontSize: 60, letterSpacing: -2, color: '#fff', lineHeight: 66 },
  delta: { fontFamily: fonts.bold, fontSize: 16 },
  profile: { fontFamily: fonts.semibold, fontSize: 13, color: '#fff', marginTop: 4 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  trophyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFF6D6', alignItems: 'center', justifyContent: 'center' },
  bench: { gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  trend: { fontFamily: fonts.semibold, fontSize: 12 },
  value: { fontFamily: fonts.bold, color: colors.text },
  alert: { fontFamily: fonts.semibold, fontSize: 12, color: '#C2410C' },
});
