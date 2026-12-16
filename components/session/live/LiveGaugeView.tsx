/**
 * Vue 2 — Jauge de barre : position de la charge en direct, vitesse instantanée, frise des reps
 * (touche une rep pour voir son détail).
 */
import { memo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { LiveFrame } from '../../device/liveMotion';
import { DETECTOR_SETTINGS } from '../../device/repDetector';
import { fonts } from '../../../constants/theme';
import { LIVE_COLORS as C, fmtSpeed, toneColor, type LiveStats } from './liveStats';
import { PhaseBadge, TipBar } from './LiveParts';

const TRACK = 300;
const PUCK = 24;
const FULL = DETECTOR_SETTINGS.partialPercent / 100;
const travel = TRACK - PUCK - 12;
const puckTop = (depth: number) => 6 + Math.min(1.1, depth) / 1.1 * travel;

function LiveGaugeView({ frame, stats }: { frame: LiveFrame | null; stats: LiveStats }) {
  const [picked, setPicked] = useState<number | null>(null);
  const sel = stats.reps.find((r) => r.index === picked) ?? stats.last;
  const zoneTop = puckTop(FULL);
  const velocity = frame?.velocity ?? 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.main}>
        <View style={styles.gaugeCol}>
          <View style={styles.track} accessibilityLabel={`Position de la charge : ${Math.round((frame?.depthNow ?? 0) * 100)} % de l'amplitude`}>
            <View style={[styles.zone, { top: zoneTop + PUCK / 2 }]} />
            <View style={[styles.puck, { top: puckTop(frame?.depthNow ?? 0) }]} />
          </View>
          <Text style={styles.zoneLabel}>vert = complète</Text>
        </View>

        <View style={styles.side}>
          <View style={styles.speedCard}>
            <View style={styles.speedHead}>
              <Text style={styles.label}>VITESSE</Text>
              <PhaseBadge phase={frame?.phase ?? 'idle'} />
            </View>
            <Text style={styles.speed}>
              {fmtSpeed(velocity)}
              <Text style={styles.unit}> m/s</Text>
            </Text>
            <View style={styles.meter}>
              <View style={[styles.meterFill, { width: `${Math.min(100, (velocity / 1.2) * 100)}%` }]} />
            </View>
          </View>

          <Text style={styles.label}>REPS · touche pour le détail</Text>
          <View style={styles.chips}>
            {stats.reps.length === 0 && <Text style={styles.empty}>En attente de la première rep.</Text>}
            {stats.reps.slice(-12).map((r) => (
              <TouchableOpacity
                key={r.index}
                onPress={() => setPicked(r.index)}
                style={[styles.chip, sel?.index === r.index && styles.chipOn]}
                accessibilityRole="button"
                accessibilityLabel={`Rep ${r.index}, ${fmtSpeed(r.velocity)} mètre par seconde, amplitude ${r.romPercent} %`}
              >
                <View style={[styles.dot, { backgroundColor: toneColor(r.tone) }]} />
                <Text style={styles.chipText}>{r.index}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {sel && (
        <View style={styles.detail}>
          <View style={styles.detailHead}>
            <Text style={styles.detailTitle}>Rep {sel.index} · {sel.partial ? 'demi-rep' : 'complète'}</Text>
            <Text style={[styles.detailVs, sel.lossPercent >= 20 && { color: '#C2410C' }]}>
              {sel.lossPercent === 0 ? 'meilleure rep' : `−${sel.lossPercent} % vs meilleure`}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Detail label="Vitesse" value={`${fmtSpeed(sel.velocity)} m/s`} />
            <Detail label="Descente" value={`${(sel.eccentricMs / 1000).toFixed(1).replace('.', ',')} s`} />
            <Detail label="Montée" value={`${(sel.concentricMs / 1000).toFixed(1).replace('.', ',')} s`} />
            <Detail label="Amplitude" value={`${sel.romPercent} %`} />
          </View>
        </View>
      )}

      <TipBar text={stats.tip} tone={stats.tipTone} />
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default memo(LiveGaugeView);

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  main: { flexDirection: 'row', gap: 14 },
  gaugeCol: { width: 80, alignItems: 'center', gap: 6 },
  track: { width: 64, height: TRACK, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  zone: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(52,199,89,0.22)', borderTopWidth: 2, borderColor: C.good, borderStyle: 'dashed' },
  puck: { position: 'absolute', left: 8, right: 8, height: PUCK, borderRadius: 12, backgroundColor: '#fff', borderWidth: 3, borderColor: '#648564' },
  zoneLabel: { color: '#7FD99A', fontFamily: fonts.semibold, fontSize: 11 },
  side: { flex: 1, gap: 10 },
  speedCard: { padding: 12, borderRadius: 16, backgroundColor: C.card },
  speedHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: C.soft, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.8 },
  speed: { color: C.text, fontFamily: fonts.bold, fontSize: 34, marginTop: 4 },
  unit: { color: C.soft, fontFamily: fonts.medium, fontSize: 13 },
  meter: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 8, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: C.good },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minWidth: 44, height: 44, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  chipOn: { borderColor: C.pale, borderWidth: 2 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  chipText: { color: C.text, fontFamily: fonts.bold, fontSize: 14 },
  empty: { color: C.soft, fontFamily: fonts.regular, fontSize: 13 },
  detail: { padding: 14, borderRadius: 16, backgroundColor: '#F5F5F5', gap: 8 },
  detailHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailTitle: { color: '#1A1A1A', fontFamily: fonts.bold, fontSize: 15 },
  detailVs: { color: '#4E6B4E', fontFamily: fonts.semibold, fontSize: 12 },
  detailRow: { flexDirection: 'row', gap: 8 },
  detailLabel: { color: '#6B7280', fontFamily: fonts.regular, fontSize: 11 },
  detailValue: { color: '#1A1A1A', fontFamily: fonts.bold, fontSize: 15 },
});
