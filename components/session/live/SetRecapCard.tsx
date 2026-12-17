/**
 * Vue 3 — Récap de fin de série (pendant le repos) : chiffres clés, courbes de vitesse réelles de
 * chaque rep superposées, amplitude rep par rep. Touche une rep pour la mettre en avant.
 */
import { memo, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';
import type { RepEvent } from '../../device/protocol';
import { DETECTOR_SETTINGS } from '../../device/repDetector';
import { fonts } from '../../../constants/theme';
import { fmtSpeed, liveStats } from './liveStats';
import type { RepReserve } from '../../strength/oneRm';

export interface SetRecapData {
  events: RepEvent[];
  /** Vitesse pendant la montée de chaque rep (même ordre que events), ~50 Hz. */
  traces: number[][];
  /** Reps qui restaient avant l'échec, d'après le ralentissement de la barre. */
  reserve?: RepReserve | null;
}

const W = 320;
const H = 170;
const LEFT = 26;
const SHADES = ['#B8D0B8', '#A8C3A8', '#8BAD8B', '#7A9E7A', '#648564', '#4E6B4E', '#3B573B', '#2F4A2F'];

function SetRecapCard({ data }: { data: SetRecapData }) {
  const [tab, setTab] = useState<'speed' | 'rom'>('speed');
  const [picked, setPicked] = useState<number | null>(null);
  const stats = useMemo(() => liveStats(data.events), [data.events]);
  const partials = stats.reps.filter((r) => r.partial).length;
  const meanV = stats.reps.length ? stats.reps.reduce((s, r) => s + r.velocity, 0) / stats.reps.length : 0;
  const meanRom = stats.reps.length ? Math.round(stats.reps.reduce((s, r) => s + r.romPercent, 0) / stats.reps.length) : 0;

  const curves = useMemo(() => {
    const maxT = Math.max(1, ...data.traces.map((t) => t.length));
    const maxV = Math.max(0.5, ...data.traces.flat()) * 1.1;
    return data.traces.map((trace, i) => {
      const pts = trace.map((v, k) => `${(LEFT + (k / maxT) * (W - LEFT - 4)).toFixed(1)},${(H - 16 - (v / maxV) * (H - 30)).toFixed(1)}`).join(' ');
      return { pts, i, maxV };
    });
  }, [data.traces]);
  const hasTraces = curves.some((c) => c.pts.length > 0);
  const maxV = curves[0]?.maxV ?? 1;

  return (
    <View style={styles.card}>
      <View style={styles.statsRow}>
        <Stat value={fmtSpeed(meanV)} label="m/s moy." />
        <Stat value={`−${stats.lossPercent} %`} label="perte" />
        <Stat value={`${meanRom} %`} label="amplitude" />
        <Stat value={String(partials)} label={partials > 1 ? 'demi-reps' : 'demi-rep'} warn={partials > 0} />
      </View>

      {data.reserve && (
        <View style={[styles.reserve, data.reserve.failure && styles.reserveFail]}>
          <Text style={styles.reserveTitle}>{data.reserve.label}</Text>
          <Text style={styles.reserveSub}>
            {data.reserve.failure
              ? 'Ta dernière rep est montée à la vitesse d’une rep maximale.'
              : data.reserve.reps === null
                ? 'La barre n’a pas encore ralenti : tu étais loin de ton max.'
                : 'Estimé d’après le ralentissement de la barre, rep après rep.'}
          </Text>
        </View>
      )}

      <View style={styles.tabs} accessibilityRole="tablist">
        <Tab label="Courbes de vitesse" on={tab === 'speed'} onPress={() => setTab('speed')} />
        <Tab label="Amplitude" on={tab === 'rom'} onPress={() => setTab('rom')} />
      </View>

      {tab === 'speed' ? (
        hasTraces ? (
          <>
            <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
              <Line x1={LEFT} y1={H - 16} x2={W} y2={H - 16} stroke="#E0E0E0" />
              <SvgText x={0} y={18} fill="#6B7280" fontSize={10} fontFamily={fonts.regular}>{fmtSpeed(maxV / 1.1)}</SvgText>
              <SvgText x={0} y={H - 13} fill="#6B7280" fontSize={10} fontFamily={fonts.regular}>0</SvgText>
              <SvgText x={W - 50} y={H - 2} fill="#6B7280" fontSize={10} fontFamily={fonts.regular}>temps →</SvgText>
              {curves.map(({ pts, i }) => {
                const r = stats.reps[i];
                if (!pts || !r) return null;
                const on = picked === null || picked === i + 1;
                return (
                  <Polyline
                    key={i}
                    points={pts}
                    fill="none"
                    stroke={r.partial ? '#FF9500' : SHADES[Math.min(SHADES.length - 1, Math.round((i / Math.max(1, curves.length - 1)) * (SHADES.length - 1)))]}
                    strokeWidth={picked === i + 1 ? 4 : 2.5}
                    strokeDasharray={r.partial ? '5 4' : undefined}
                    strokeLinecap="round"
                    opacity={on ? 1 : 0.18}
                  />
                );
              })}
            </Svg>
            <Text style={styles.hint}>Une rep lente donne une courbe plus basse et plus longue. Touche une rep pour la voir.</Text>
          </>
        ) : (
          <Text style={styles.hint}>Courbes indisponibles pour cette série (reps comptées par le boîtier lui-même).</Text>
        )
      ) : (
        <>
          <View style={styles.romBox}>
            {stats.reps.map((r) => (
              <View key={r.index} style={styles.romCol}>
                <View style={[styles.romBar, { height: (Math.min(110, r.romPercent) / 110) * 140, backgroundColor: r.partial ? '#FF9500' : picked === r.index ? '#192D19' : '#8BAD8B' }]} />
              </View>
            ))}
            <View style={[styles.romLine, { bottom: (DETECTOR_SETTINGS.partialPercent / 110) * 140 }]} />
          </View>
          <Text style={styles.hint}>Pointillé : {DETECTOR_SETTINGS.partialPercent} % de ton amplitude habituelle. En dessous, la rep compte comme demi-rep.</Text>
        </>
      )}

      <View style={styles.chips}>
        {stats.reps.map((r) => {
          const on = picked === r.index;
          return (
            <TouchableOpacity
              key={r.index}
              onPress={() => setPicked(on ? null : r.index)}
              style={[styles.chip, r.partial && styles.chipPartial, on && styles.chipOn]}
              accessibilityRole="button"
              accessibilityLabel={`Rep ${r.index}`}
            >
              <Text style={[styles.chipText, r.partial && { color: '#C2410C' }, on && { color: '#fff' }]}>{r.index}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function Stat({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, warn && { color: '#C2410C' }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.tab, on && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
      <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default memo(SetRecapCard);

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, gap: 10, marginTop: 12, width: '100%' },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F5F5F5', alignItems: 'center' },
  statValue: { color: '#1A1A1A', fontFamily: fonts.bold, fontSize: 17 },
  statLabel: { color: '#6B7280', fontFamily: fonts.regular, fontSize: 11 },
  reserve: { padding: 12, borderRadius: 12, backgroundColor: '#E8F5E9', gap: 2 },
  reserveFail: { backgroundColor: '#FFF1E0' },
  reserveTitle: { color: '#192D19', fontFamily: fonts.bold, fontSize: 14 },
  reserveSub: { color: '#4B5563', fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: '#F0F0F0' },
  tab: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: '#FFFFFF' },
  tabText: { color: '#6B7280', fontFamily: fonts.bold, fontSize: 13 },
  tabTextOn: { color: '#192D19' },
  hint: { color: '#6B7280', fontFamily: fonts.regular, fontSize: 12 },
  romBox: { height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  romLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderColor: '#C2410C', borderStyle: 'dashed', zIndex: 1 },
  romCol: { flex: 1, maxWidth: 40 },
  romBar: { width: '100%', borderRadius: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minWidth: 44, height: 44, borderRadius: 12, backgroundColor: '#F0F5F0', borderWidth: 1, borderColor: '#E0E0E0', alignItems: 'center', justifyContent: 'center' },
  chipPartial: { backgroundColor: '#FFF1E0' },
  chipOn: { backgroundColor: '#192D19', borderColor: '#192D19' },
  chipText: { color: '#2F4A2F', fontFamily: fonts.bold, fontSize: 13 },
});
