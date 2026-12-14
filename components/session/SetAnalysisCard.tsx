/**
 * Analyse de la série par le moteur MyRep, affichée pendant le repos (toutes les formules).
 * Ce que le boîtier a vu, et ce qu'il conseille pour la série suivante.
 */
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Activity, ArrowDown, ArrowUp, Equal, Ruler } from 'lucide-react-native';
import type { SetDecision, Verdict } from '../device/setDecision';
import { colors, fonts } from '../../constants/theme';

const STYLE: Record<Verdict, { color: string; bg: string; label: string; Icon: typeof ArrowUp }> = {
  increase: { color: '#2E7D32', bg: '#E8F5E9', label: 'Monter', Icon: ArrowUp },
  keep: { color: '#4E6B4E', bg: '#EEF2EE', label: 'Garder', Icon: Equal },
  decrease: { color: '#C2410C', bg: '#FFF1E6', label: 'Baisser', Icon: ArrowDown },
  technique: { color: '#B45309', bg: '#FEF3C7', label: 'Technique', Icon: Ruler },
};

const kg = (n: number) => `${String(n).replace('.', ',')} kg`;

interface Props {
  decision: SetDecision;
  currentWeight: number;
  onApply: (weight: number) => void;
}

export default function SetAnalysisCard({ decision, currentWeight, onApply }: Props) {
  const style = STYLE[decision.verdict];
  const { Icon } = style;
  const canApply = decision.nextWeightKg != null && decision.nextWeightKg !== currentWeight;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Activity size={16} color={colors.primary} />
        <Text style={styles.label}>
          {decision.basis === 'sensor' ? 'Analyse du boîtier' : 'Analyse de la série'}
        </Text>
        <View style={[styles.chip, { backgroundColor: style.bg }]}>
          <Icon size={13} color={style.color} />
          <Text style={[styles.chipText, { color: style.color }]}>{style.label}</Text>
        </View>
      </View>

      <Text style={styles.title}>{decision.title}</Text>

      {decision.signals.map((signal, i) => (
        <Text key={i} style={styles.signal}>• {signal}</Text>
      ))}

      {(decision.nextReps != null || decision.extraRestSeconds > 0) && (
        <Text style={styles.extra}>
          {decision.nextReps != null ? `Vise ${decision.nextReps} répétitions. ` : ''}
          {decision.extraRestSeconds > 0 ? `Prends ${decision.extraRestSeconds} s de repos en plus.` : ''}
        </Text>
      )}

      {canApply && (
        <TouchableOpacity
          style={[styles.apply, { backgroundColor: style.color }]}
          onPress={() => onApply(decision.nextWeightKg as number)}
          accessibilityRole="button"
        >
          <Text style={styles.applyText}>
            Passer à {kg(decision.nextWeightKg as number)} ({decision.nextWeightKg! > currentWeight ? '+' : '−'}
            {kg(Math.abs(Math.round((decision.nextWeightKg! - currentWeight) * 10) / 10))})
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E8F5E9',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  label: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12 },
  title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: '#1E1E1E', marginBottom: 6 },
  signal: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: '#444' },
  extra: { fontFamily: fonts.medium, fontSize: 14, color: '#333', marginTop: 6 },
  apply: { marginTop: 12, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  applyText: { fontFamily: fonts.semibold, fontSize: 15, color: '#FFFFFF' },
});
