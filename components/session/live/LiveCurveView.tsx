/**
 * Vue 1 — Courbe en direct : hauteur de la charge sur les 6 dernières secondes, zone verte =
 * amplitude complète, chiffres de la dernière rep et vitesse de chaque rep.
 */
import { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import type { LiveFrame } from '../../device/liveMotion';
import { DETECTOR_SETTINGS } from '../../device/repDetector';
import { fonts } from '../../../constants/theme';
import { LIVE_COLORS as C, fmtSpeed, toneColor, type LiveStats } from './liveStats';
import { PhaseBadge, StatTile, TipBar } from './LiveParts';

const W = 320;
const H = 150;
const TOP = 8;
const FULL = DETECTOR_SETTINGS.partialPercent / 100; // 0,8 : à partir d'ici la rep est complète
const yOf = (depth: number) => TOP + (depth / 1.1) * (H - TOP - 6);

function LiveCurveView({ frame, stats }: { frame: LiveFrame | null; stats: LiveStats }) {
  const points = frame
    ? frame.depth.map((d, i) => `${((i / (frame.depth.length - 1)) * (W - 12)).toFixed(1)},${yOf(d).toFixed(1)}`).join(' ')
    : '';
  const maxV = Math.max(0.6, stats.bestVelocity * 1.15);
  const fatigueY = stats.bestVelocity > 0 ? (stats.bestVelocity * 0.75) / maxV : null;
  const { last } = stats;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <StatTile label="VITESSE" value={last ? fmtSpeed(last.velocity) : '–'} unit="m/s" />
        <StatTile label="AMPLITUDE" value={last ? String(last.romPercent) : '–'} unit="%" color={last?.partial ? C.warn : C.text} />
        <StatTile label="PERTE" value={String(stats.lossPercent)} unit="%" color={stats.lossPercent >= 30 ? '#FF6B63' : stats.lossPercent >= 20 ? C.warn : C.text} />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Mouvement en direct</Text>
          <PhaseBadge phase={frame?.phase ?? 'idle'} />
        </View>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <Rect x={0} y={yOf(FULL)} width={W} height={H - yOf(FULL)} fill="rgba(52,199,89,0.14)" />
          <Line x1={0} y1={yOf(FULL)} x2={W} y2={yOf(FULL)} stroke={C.good} strokeWidth={1} strokeDasharray="4 4" />
          {!!points && <Polyline points={points} fill="none" stroke={C.pale} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />}
          {frame && <Circle cx={W - 12} cy={yOf(frame.depthNow)} r={6} fill="#fff" stroke="#648564" strokeWidth={3} />}
        </Svg>
        <Text style={styles.zoneLabel}>ZONE VERTE = AMPLITUDE COMPLÈTE</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Vitesse par rep</Text>
          <Text style={styles.cardHint}>pointillé = seuil de fatigue</Text>
        </View>
        <View style={styles.bars}>
          {fatigueY !== null && <View style={[styles.fatigueLine, { bottom: 18 + fatigueY * 70 }]} />}
          {stats.reps.length === 0 && <Text style={styles.empty}>Les reps apparaîtront ici.</Text>}
          {stats.reps.slice(-10).map((r) => (
            <View key={r.index} style={styles.barCol}>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(6, (r.velocity / maxV) * 70) },
                  r.partial ? styles.barPartial : { backgroundColor: r.tone === 'good' ? C.goodSoft : toneColor(r.tone) },
                ]}
              />
              <Text style={styles.barLabel}>{r.partial ? '½' : fmtSpeed(r.velocity)}</Text>
            </View>
          ))}
        </View>
      </View>

      <TipBar text={stats.tip} tone={stats.tipTone} />
    </View>
  );
}

export default memo(LiveCurveView);

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  card: { borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: C.line, padding: 12 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { color: C.text, fontFamily: fonts.bold, fontSize: 13 },
  cardHint: { color: C.soft, fontFamily: fonts.regular, fontSize: 12 },
  zoneLabel: { color: '#7FD99A', fontFamily: fonts.semibold, fontSize: 10, marginTop: 4 },
  bars: { height: 92, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barCol: { flex: 1, alignItems: 'center', gap: 4, maxWidth: 44 },
  bar: { width: '100%', borderRadius: 6 },
  barPartial: { borderWidth: 2, borderColor: C.warn, borderStyle: 'dashed', backgroundColor: 'transparent' },
  barLabel: { color: C.pale, fontFamily: fonts.semibold, fontSize: 10 },
  fatigueLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderColor: C.warn, borderStyle: 'dashed' },
  empty: { color: C.soft, fontFamily: fonts.regular, fontSize: 13, alignSelf: 'center', flex: 1, textAlign: 'center', marginBottom: 30 },
});
