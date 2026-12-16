/** Petits éléments communs aux vues en direct. */
import { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Zap } from 'lucide-react-native';
import type { MotionPhase } from '../../device/liveMotion';
import { fonts } from '../../../constants/theme';
import { LIVE_COLORS as C, type LiveStats } from './liveStats';

const PHASES: Record<MotionPhase, { label: string; bg: string }> = {
  idle: { label: 'Prêt', bg: '#D8E8D8' },
  down: { label: 'Descente', bg: '#A8C3A8' },
  bottom: { label: 'En bas', bg: '#C6DBC6' },
  up: { label: 'Montée', bg: '#34C759' },
  top: { label: 'En haut', bg: '#D8E8D8' },
};

export const PhaseBadge = memo(function PhaseBadge({ phase }: { phase: MotionPhase }) {
  const p = PHASES[phase];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]} accessibilityLabel={`Phase : ${p.label}`}>
      <Text style={styles.badgeText}>{p.label}</Text>
    </View>
  );
});

export const StatTile = memo(function StatTile({ label, value, unit, color = C.text }: { label: string; value: string; unit: string; color?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, { color }]}>
        {value}
        <Text style={styles.tileUnit}> {unit}</Text>
      </Text>
    </View>
  );
});

const TIP_BG: Record<LiveStats['tipTone'], string> = { idle: '#D8E8D8', good: '#C6DBC6', tired: '#FFC680', heavy: '#FF9D97', partial: '#FFC680' };

export const TipBar = memo(function TipBar({ text, tone }: { text: string; tone: LiveStats['tipTone'] }) {
  return (
    <View style={[styles.tip, { backgroundColor: TIP_BG[tone] }]} accessibilityLiveRegion="polite">
      <Zap size={18} color={C.deep} />
      <Text style={styles.tipText}>{text}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  badgeText: { color: C.deep, fontFamily: fonts.bold, fontSize: 13 },
  tile: { flex: 1, padding: 10, borderRadius: 14, backgroundColor: C.card },
  tileLabel: { color: C.soft, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.8 },
  tileValue: { fontFamily: fonts.bold, fontSize: 21, marginTop: 2 },
  tileUnit: { color: C.soft, fontFamily: fonts.medium, fontSize: 12 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  tipText: { flex: 1, color: C.deep, fontFamily: fonts.semibold, fontSize: 14 },
});
