/**
 * Blocs de l'accueil (refonte) :
 * - TodayHero : la séance du jour (programme en cours, sinon ta dernière séance), avec la forme
 *   mesurée par le boîtier lors de la dernière séance ;
 * - WeekCard : ta semaine, jour par jour ;
 * - NextTrophyCard : le trophée le plus proche d'être débloqué ;
 * - CoachCard : ta progression de force à charge égale, calculée sur l'appareil ;
 * - WorkoutRow : une séance à lancer.
 */
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Check, MessageSquare, Play, Plus, Zap } from 'lucide-react-native';
import { colors, fonts } from '../../constants/theme';
import type { WorkoutWithExercises } from '../WorkoutStorage';
import type { ProgramProgress } from '../programPlan';
import type { Trophy } from '../TrophySystem';
import TrophyBadge from '../TrophyBadge';
import type { Readiness, StrengthTrend } from '../velocityProfile';
import { Card, HeroCard, ui } from '../ui/kit';

const pct = (n: number) => `${n > 0 ? '+' : ''}${n} %`;

export function TodayHero({
  program,
  fallback,
  readiness,
}: {
  program: ProgramProgress | null;
  fallback: WorkoutWithExercises | null;
  readiness: Readiness | null;
}) {
  const session = program?.next ?? fallback;
  const exercises = session?.exercises ?? [];
  return (
    <HeroCard>
      <View style={ui.rowBetween}>
        <Text style={ui.kicker}>{program?.next ? 'SÉANCE DU JOUR' : session ? 'REPRENDRE' : 'BIENVENUE'}</Text>
        {program?.next ? (
          <Text style={[ui.heroPill, styles.shrink]} numberOfLines={1}>{program.name} · {program.done}/{program.total}</Text>
        ) : null}
      </View>
      <View style={{ gap: 4 }}>
        <Text style={ui.heroTitle} numberOfLines={2}>{session ? session.name : 'Ta première séance'}</Text>
        <Text style={ui.heroText} numberOfLines={2}>
          {session
            ? `${exercises.map((e) => e.name).slice(0, 3).join(' · ')}${exercises.length > 3 ? ` · +${exercises.length - 3}` : ''}${session.duration_minutes ? ` · ${session.duration_minutes} min` : ''}`
            : 'Choisis tes exercices, ou demande un programme au coach.'}
        </Text>
      </View>
      {readiness ? (
        <View style={ui.heroInset}>
          <Zap size={18} color="#7FD99A" />
          <Text style={styles.insetText}>
            <Text style={styles.bold}>Forme mesurée : {pct(readiness.percent)}. </Text>
            {readiness.percent >= 3
              ? 'Ta barre montait plus vite que d’habitude à la dernière séance : charges validées.'
              : readiness.percent <= -5
                ? 'Ta barre était plus lente que d’habitude : écoute-toi sur les séries lourdes.'
                : 'Vitesse conforme à ton profil habituel.'}
          </Text>
        </View>
      ) : null}
      <TouchableOpacity
        style={ui.primaryButton}
        accessibilityRole="button"
        onPress={() => router.push(session ? `/workout/${session.id}` : '/workout/create')}
      >
        {session ? <Play size={18} color="#fff" fill="#fff" /> : <Plus size={18} color="#fff" />}
        <Text style={ui.primaryButtonText}>{session ? 'Démarrer la séance' : 'Créer une séance'}</Text>
      </TouchableOpacity>
    </HeroCard>
  );
}

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function WeekCard({ byDay, today }: { byDay: number[]; today: number }) {
  return (
    <Card onPress={() => router.push('/stats')}>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Ta semaine</Text>
        <Text style={ui.link}>Historique</Text>
      </View>
      <View style={styles.week}>
        {DAYS.map((d, i) => {
          const done = byDay[i] > 0;
          return (
            <View key={i} style={styles.day}>
              <View style={[styles.dayDot, done && styles.dayDone, i === today && styles.dayToday]}>
                {done ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
              </View>
              <Text style={[styles.dayLabel, i === today && styles.dayLabelToday]}>{d}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

export function NextTrophyCard({ trophy }: { trophy: Trophy | null }) {
  if (!trophy) return null;
  return (
    <Card onPress={() => router.push('/trophies')} style={styles.rowCard}>
      <View style={styles.trophyIcon}>
        <TrophyBadge category={trophy.category} tier={trophy.tier} size={26} />
      </View>
      <View style={styles.flex}>
        <View style={ui.rowBetween}>
          <Text style={[ui.cardTitle, styles.shrink, { fontSize: 14 }]} numberOfLines={1}>Prochain trophée : {trophy.name}</Text>
          <Text style={ui.muted}>{trophy.progress} %</Text>
        </View>
        <Text style={ui.muted} numberOfLines={1}>{trophy.description}</Text>
        <View style={[ui.track, { marginTop: 8 }]}>
          <View style={[ui.fill, { width: `${trophy.progress}%` }]} />
        </View>
      </View>
    </Card>
  );
}

export function CoachCard({ exercise, trend }: { exercise: string; trend: StrengthTrend }) {
  const gain = trend.gainPercent ?? 0;
  return (
    <Card tint onPress={() => router.push('/stats')}>
      <View style={ui.row}>
        <MessageSquare size={15} color={colors.primaryDark} />
        <Text style={[ui.kicker, { color: colors.primaryDark }]}>TA FORCE, MESURÉE</Text>
      </View>
      <Text style={ui.body}>
        {gain > 0
          ? `À ${trend.referenceLoadKg} kg, ta barre monte ${gain} % plus vite qu’il y a quelques semaines au ${exercise.toLowerCase()} : tu as gagné en force.`
          : `Au ${exercise.toLowerCase()}, ta vitesse à ${trend.referenceLoadKg} kg est stable. Une semaine plus légère peut relancer la progression.`}
      </Text>
      <Text style={ui.link}>Voir ma progression</Text>
    </Card>
  );
}

/** Ligne de séance réutilisable (accueil, séances). */
export function WorkoutRow({ workout, meta, right }: { workout: WorkoutWithExercises; meta?: string; right?: React.ReactNode }) {
  return (
    <Card onPress={() => router.push(`/workout/${workout.id}`)} style={styles.rowCard}>
      <View style={styles.playIcon}>
        <Play size={16} color="#fff" fill="#fff" />
      </View>
      <View style={styles.flex}>
        <Text style={[ui.cardTitle, { fontSize: 15 }]} numberOfLines={1}>{workout.name}</Text>
        <Text style={ui.muted} numberOfLines={1}>
          {meta ?? `${workout.exercises.length} exercice${workout.exercises.length > 1 ? 's' : ''}${workout.duration_minutes ? ` · ${workout.duration_minutes} min` : ''}`}
        </Text>
      </View>
      {right}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  bold: { fontFamily: fonts.bold, color: '#fff' },
  insetText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.primaryTint },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6 },
  dayDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  dayDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayToday: { borderWidth: 2, borderColor: colors.primaryDeep },
  dayLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  dayLabelToday: { fontFamily: fonts.bold, color: colors.text },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  trophyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#FFF6D6', alignItems: 'center', justifyContent: 'center' },
  playIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
