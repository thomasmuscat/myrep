/**
 * Cartes de l'accueil issues de la refonte :
 * - Séance du jour : la prochaine séance du programme en cours, et la forme mesurée par le boîtier
 *   lors de la dernière séance (vitesse comparée à ton profil charge-vitesse) ;
 * - Prochain trophée : celui qui est le plus près d'être débloqué ;
 * - Le mot du coach : ta progression de force à charge égale, calculée sur l'appareil.
 */
import { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MessageSquare, Play, Zap } from 'lucide-react-native';
import { colors, fonts, heroGradient, radius } from '../../constants/theme';
import type { WorkoutHistory, WorkoutWithExercises } from '../WorkoutStorage';
import { programProgress } from '../programPlan';
import { computeTrophies } from '../TrophySystem';
import TrophyBadge from '../TrophyBadge';
import { lastSessionReadiness, measuredExercises, strengthTrend, velocityPoints } from '../velocityProfile';

interface Props {
  history: WorkoutHistory[];
  workouts: WorkoutWithExercises[];
  programNames: Record<string, string>;
}

const pct = (n: number) => `${n > 0 ? '+' : ''}${n} %`;

export default function HomeInsights({ history, workouts, programNames }: Props) {
  const data = useMemo(() => {
    const points = velocityPoints(history);
    const program = programProgress(workouts, history, programNames).find((p) => p.next) ?? null;
    const readiness = lastSessionReadiness(points);
    const trends = measuredExercises(points)
      .map((name) => ({ name, trend: strengthTrend(points, name) }))
      .filter((t) => t.trend?.gainPercent !== null && t.trend?.gainPercent !== undefined);
    const best = trends.sort((a, b) => (b.trend!.gainPercent ?? 0) - (a.trend!.gainPercent ?? 0))[0] ?? null;
    const nextTrophy = computeTrophies(history)
      .filter((t) => !t.isUnlocked)
      .sort((a, b) => b.progress - a.progress)[0] ?? null;
    return { program, readiness, best, nextTrophy };
  }, [history, workouts, programNames]);

  const { program, readiness, best, nextTrophy } = data;
  const next = program?.next ?? null;

  return (
    <View style={styles.stack}>
      {next ? (
        <LinearGradient colors={heroGradient} style={styles.today}>
          <View style={styles.todayTop}>
            <Text style={styles.kicker}>SÉANCE DU JOUR</Text>
            <Text style={styles.chip} numberOfLines={1}>{program!.name} · {program!.done}/{program!.total}</Text>
          </View>
          <Text style={styles.todayTitle} numberOfLines={2}>{next.name}</Text>
          <Text style={styles.todayMeta} numberOfLines={2}>
            {next.exercises.map((e) => e.name).slice(0, 3).join(' · ')}
            {next.exercises.length > 3 ? ` · +${next.exercises.length - 3}` : ''}
          </Text>
          {readiness ? (
            <View style={styles.readiness}>
              <Zap size={18} color="#7FD99A" />
              <Text style={styles.readinessText}>
                <Text style={styles.bold}>Forme mesurée : {pct(readiness.percent)}. </Text>
                {readiness.percent >= 3
                  ? 'Ta barre montait plus vite que d’habitude à la dernière séance : charges validées.'
                  : readiness.percent <= -5
                    ? 'Ta barre était plus lente que d’habitude : écoute-toi sur les séries lourdes.'
                    : 'Vitesse conforme à ton profil habituel.'}
              </Text>
            </View>
          ) : null}
          <TouchableOpacity style={styles.startButton} onPress={() => router.push(`/workout/${next.id}`)} accessibilityRole="button">
            <Play size={18} color="#fff" fill="#fff" />
            <Text style={styles.startText}>Démarrer la séance</Text>
          </TouchableOpacity>
        </LinearGradient>
      ) : null}

      {nextTrophy ? (
        <TouchableOpacity style={styles.card} onPress={() => router.push('/profile')} accessibilityRole="button">
          <View style={styles.trophyIcon}>
            <TrophyBadge category={nextTrophy.category} tier={nextTrophy.tier} size={26} />
          </View>
          <View style={styles.flex}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle} numberOfLines={1}>Prochain trophée : {nextTrophy.name}</Text>
              <Text style={styles.muted}>{nextTrophy.progress} %</Text>
            </View>
            <Text style={styles.muted} numberOfLines={1}>{nextTrophy.description}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${nextTrophy.progress}%` }]} />
            </View>
          </View>
        </TouchableOpacity>
      ) : null}

      {best && best.trend ? (
        <TouchableOpacity style={styles.coach} onPress={() => router.push('/stats')} accessibilityRole="button">
          <View style={styles.coachHead}>
            <MessageSquare size={15} color={colors.primaryDark} />
            <Text style={styles.coachKicker}>TA FORCE, MESURÉE</Text>
          </View>
          <Text style={styles.coachText}>
            {(best.trend.gainPercent ?? 0) > 0
              ? `À ${best.trend.referenceLoadKg} kg, ta barre monte ${best.trend.gainPercent} % plus vite qu’il y a quelques semaines au ${best.name.toLowerCase()} : tu as gagné en force.`
              : `Au ${best.name.toLowerCase()}, ta vitesse à ${best.trend.referenceLoadKg} kg est stable. Une semaine plus légère peut relancer la progression.`}
          </Text>
          <Text style={styles.link}>Voir ma progression</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14, marginBottom: 16 },
  today: { borderRadius: 22, padding: 18, gap: 10 },
  todayTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  kicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.sage[2] },
  chip: {
    flexShrink: 1, fontFamily: fonts.semibold, fontSize: 12, color: colors.primaryTint,
    backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, overflow: 'hidden',
  },
  todayTitle: { fontFamily: fonts.title, fontSize: 26, color: '#fff' },
  todayMeta: { fontFamily: fonts.regular, fontSize: 14, color: colors.sage[2] },
  readiness: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  readinessText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.primaryTint },
  bold: { fontFamily: fonts.bold, color: '#fff' },
  startButton: {
    height: 50, borderRadius: 14, backgroundColor: colors.primary, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2,
  },
  startText: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  card: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, borderRadius: 18, backgroundColor: colors.surface },
  trophyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#FFF6D6', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.primaryTint, overflow: 'hidden', marginTop: 8 },
  fill: { height: 8, backgroundColor: colors.primary },
  coach: { padding: 16, borderRadius: 18, backgroundColor: colors.primaryTint, gap: 8 },
  coachHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coachKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.primaryDark },
  coachText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.text },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
});
