/**
 * Cartes « vitesse » de la refonte, calculées à partir de l'historique du boîtier :
 * - StrengthCard (écran Stats) : vitesse à charge égale, semaine après semaine ;
 * - OneRmCard (écran MPI) : 1RM estimé en reliant la vitesse (profil charge-vitesse) et les reps
 *   faites à l'échec ou près de l'échec (voir strength/oneRm.ts).
 * Sans assez de mesures, chaque carte explique ce qu'il faut pour l'activer.
 */
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { colors, fonts, radius } from '../../constants/theme';
import type { WorkoutHistory } from '../WorkoutStorage';
import {
  estimateOneRm,
  loadVelocityProfile,
  measuredExercises,
  strengthTrend,
  velocityPoints,
  type VelocityPoint,
  normalizeExercise,
} from '../velocityProfile';
import { combinedOneRm, describeSet } from '../strength/oneRm';

/** Largeur des graphiques : s'adapte aux petits téléphones. */
const useChartWidth = () => Math.max(240, Math.min(320, useWindowDimensions().width - 90));
const fmt = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

function ExerciseChips({ names, selected, onSelect }: { names: string[]; selected: string; onSelect: (n: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {names.map((name) => {
        const on = name === selected;
        return (
          <TouchableOpacity
            key={name}
            onPress={() => onSelect(name)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{name}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

function useExercises(history: WorkoutHistory[]) {
  const points = useMemo(() => velocityPoints(history), [history]);
  const names = useMemo(() => measuredExercises(points), [points]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && names.includes(picked) ? picked : names[0] ?? '';
  return { points, names, selected, setPicked };
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>{text}</Text>
    </View>
  );
}

export function StrengthCard({ history }: { history: WorkoutHistory[] }) {
  const { points, names, selected, setPicked } = useExercises(history);
  const trend = useMemo(() => (selected ? strengthTrend(points, selected) : null), [points, selected]);
  const CHART_W = useChartWidth();

  if (!names.length || !trend) {
    return (
      <Empty
        title="Ta force, sans test de max"
        text="Fais quelques séances avec le boîtier connecté : MyRep suivra la vitesse de ta barre à charge égale, semaine après semaine."
      />
    );
  }

  const values = trend.weekly.filter((v): v is number => v !== null);
  const min = Math.min(...values) * 0.95, max = Math.max(...values) * 1.05;
  const xy = trend.weekly.map((v, i) =>
    v === null ? null : { x: 8 + (i / (trend.weekly.length - 1)) * (CHART_W - 16), y: 120 - ((v - min) / Math.max(0.001, max - min)) * 105 },
  );
  const drawn = xy.filter((p): p is { x: number; y: number } => p !== null);
  const line = drawn.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const gain = trend.gainPercent;

  return (
    <View style={styles.card}>
      <ExerciseChips names={names} selected={selected} onSelect={setPicked} />
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={styles.title}>Ta force, sans test de max</Text>
          <Text style={styles.sub}>Vitesse de la barre ramenée à {trend.referenceLoadKg} kg, sur 8 semaines</Text>
        </View>
        {gain !== null ? <Text style={[styles.big, gain < 0 && { color: colors.warning }]}>{gain > 0 ? '+' : ''}{gain} %</Text> : null}
      </View>
      <Svg width={CHART_W} height={130} accessibilityLabel="Vitesse à charge égale par semaine">
        <Line x1={0} y1={125} x2={CHART_W} y2={125} stroke={colors.borderStrong} />
        {drawn.length > 1 ? (
          <Polygon points={`${drawn[0].x},125 ${line} ${drawn[drawn.length - 1].x},125`} fill={colors.primaryTint} />
        ) : null}
        <Polyline points={line} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        {drawn.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={i === drawn.length - 1 ? 6 : 4} fill={i === drawn.length - 1 ? colors.primary : '#fff'} stroke={colors.primary} strokeWidth={2} />
        ))}
      </Svg>
      <View style={styles.rowBetween}>
        <Text style={styles.axis}>il y a 8 sem.</Text>
        <Text style={styles.axis}>cette semaine · {fmt(values[values.length - 1])} m/s</Text>
      </View>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          {gain === null
            ? 'Encore une semaine de mesures et la tendance s’affichera.'
            : gain >= 3
              ? `À ${trend.referenceLoadKg} kg, ta barre monte ${gain} % plus vite : tu es plus fort, sans avoir testé ton max.`
              : gain <= -3
                ? 'Ta vitesse baisse : fatigue accumulée ? Une semaine plus légère peut aider.'
                : 'Vitesse stable à charge égale : tu maintiens ta force.'}
        </Text>
      </View>
    </View>
  );
}

export function OneRmCard({ history }: { history: WorkoutHistory[] }) {
  const points = useMemo(() => velocityPoints(history), [history]);
  // Exercices avec des mesures du boîtier OU des séries notées « à l'échec ».
  const names = useMemo(() => {
    const list = measuredExercises(points);
    const seen = new Set(list.map(normalizeExercise));
    for (const h of history) for (const ex of h.exercises ?? []) {
      if (!seen.has(normalizeExercise(ex.name)) && (ex.performed_sets ?? []).some((s) => s.toFailure)) {
        seen.add(normalizeExercise(ex.name));
        list.push(ex.name);
      }
    }
    return list;
  }, [points, history]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && names.includes(picked) ? picked : names[0] ?? '';
  const result = useMemo(() => {
    if (!selected) return null;
    const profile = loadVelocityProfile(points, selected);
    const est = estimateOneRm(points, selected);
    return { chart: profile && est ? { profile, est } : null, combined: combinedOneRm(history, selected) };
  }, [points, history, selected]);

  if (!names.length) {
    return (
      <Empty
        title="1RM estimé, sans test de max"
        text="Deux façons de l’obtenir, qui se complètent : des séries mesurées par le boîtier à des charges différentes (la vitesse), et des séries menées à l’échec ou près de l’échec (les reps). Coche « Série menée à l’échec » pendant ta séance."
      />
    );
  }

  const c = result?.combined ?? null;
  const kg = (v: number) => `${fmt(v, v % 1 ? 1 : 0)} kg`;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>1RM estimé, sans test de max</Text>
      <Text style={styles.sub}>
        MyRep relie ta vitesse de montée et les reps que tu fais à l’échec. Plus une source est sûre, plus elle compte.
      </Text>
      <ExerciseChips names={names} selected={selected} onSelect={setPicked} />
      {c ? (
        <>
          <View style={styles.result}>
            <View>
              <Text style={styles.resultLabel}>1RM estimé</Text>
              <Text style={styles.resultValue}>{kg(c.kg)}</Text>
            </View>
            <Text style={styles.resultSide}>
              {c.method === 'combiné' ? 'vitesse + reps' : c.method === 'vitesse' ? 'par la vitesse' : 'par les reps'}
              {'\n'}précision ± {kg(c.errorKg)}
            </Text>
          </View>
          <View style={styles.sources}>
            <SourceRow
              label="Par la vitesse"
              value={c.velocity ? kg(c.velocity.kg) : '—'}
              detail={c.velocity ? `${c.velocity.sets} séries mesurées à des charges différentes` : 'Au moins 3 séries mesurées, avec des charges qui varient d’au moins 10 %'}
            />
            <SourceRow
              label="Par les reps"
              value={c.reps ? kg(c.reps.kg) : '—'}
              detail={c.reps ? `${describeSet(c.reps.best)}${c.reps.sets > 1 ? ` · ${c.reps.sets} séries` : ''}` : 'Une série à l’échec (cochée) ou proche de l’échec (vue par le boîtier), 15 reps au plus'}
            />
          </View>
          {c.insight && (
            <View style={styles.note}>
              <Text style={styles.noteText}>{c.insight}</Text>
            </View>
          )}
        </>
      ) : (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Pas encore assez d’informations pour cet exercice : fais 3 séries mesurées avec des charges qui varient d’au moins 10 %, ou une série menée à l’échec.
          </Text>
        </View>
      )}
      {result?.chart && <ProfileChart points={points} result={result.chart} />}
    </View>
  );
}

function SourceRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <View style={styles.sourceRow}>
      <View style={styles.flex}>
        <Text style={styles.sourceLabel}>{label}</Text>
        <Text style={styles.sourceDetail}>{detail}</Text>
      </View>
      <Text style={styles.sourceValue}>{value}</Text>
    </View>
  );
}

function ProfileChart({
  result,
}: {
  points: VelocityPoint[];
  result: { profile: NonNullable<ReturnType<typeof loadVelocityProfile>>; est: NonNullable<ReturnType<typeof estimateOneRm>> };
}) {
  const { profile, est } = result;
  const CHART_W = useChartWidth();
  const maxLoad = Math.ceil((est.kg * 1.1) / 10) * 10;
  const vMax = Math.max(1, ...profile.points.map((p) => p.velocity)) * 1.05;
  const X = (kg: number) => 30 + (kg / maxLoad) * (CHART_W - 40);
  const Y = (v: number) => 150 - (v / vMax) * 140;
  const minLoad = Math.min(...profile.points.map((p) => p.loadKg));
  return (
    <>
      <Svg width={CHART_W} height={170} accessibilityLabel="Profil charge-vitesse">
        <Line x1={30} y1={150} x2={CHART_W} y2={150} stroke={colors.borderStrong} />
        <Line x1={30} y1={8} x2={30} y2={150} stroke={colors.borderStrong} />
        <SvgText x={0} y={14} fontSize={10} fill={colors.textSecondary}>{fmt(vMax, 1)} m/s</SvgText>
        <SvgText x={CHART_W - 66} y={166} fontSize={10} fill={colors.textSecondary}>charge (kg)</SvgText>
        <Line x1={30} y1={Y(est.minimalVelocity)} x2={CHART_W} y2={Y(est.minimalVelocity)} stroke="#C2410C" strokeDasharray="4 4" />
        <SvgText x={34} y={Y(est.minimalVelocity) - 5} fontSize={10} fill="#C2410C">vitesse d’une rep max</SvgText>
        <Line
          x1={X(minLoad)} y1={Y(profile.intercept + profile.slope * minLoad)}
          x2={X(est.kg)} y2={Y(est.minimalVelocity)}
          stroke={colors.primary} strokeWidth={2.5}
        />
        {profile.points.map((p, i) => <Circle key={i} cx={X(p.loadKg)} cy={Y(p.velocity)} r={4.5} fill={colors.sage[0]} />)}
        <Circle cx={X(est.kg)} cy={Y(est.minimalVelocity)} r={7} fill={colors.primaryDeep} />
      </Svg>
      <Text style={styles.axis}>Profil charge-vitesse : chaque point est une série mesurée ; le rond foncé, le 1RM par la vitesse.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary, marginTop: 2 },
  big: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryDark },
  axis: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: '#fff', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
  chipTextOn: { color: '#fff' },
  note: { padding: 12, borderRadius: 12, backgroundColor: colors.primaryTint },
  noteText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.text },
  sources: { gap: 8 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: '#F5F5F5' },
  sourceLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  sourceDetail: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.textSecondary, marginTop: 2 },
  sourceValue: { fontFamily: fonts.bold, fontSize: 17, color: colors.primaryDark },
  result: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 14, backgroundColor: colors.primaryTint },
  resultLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.primaryDark },
  resultValue: { fontFamily: fonts.bold, fontSize: 26, color: colors.text },
  resultSide: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, textAlign: 'right' },
});
