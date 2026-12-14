/**
 * Récap IA de fin de séance (formules Coach et Premium).
 * Affiché sur l'écran de fin de séance, sur fond vert.
 */
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Sparkles, ThumbsUp, Target, Wrench, Moon } from 'lucide-react-native';
import type { SessionRecap } from '../WorkoutStorage';
import { colors, fonts } from '../../constants/theme';

interface Props {
  recap: SessionRecap | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const Section = ({ icon, title, items }: { icon: React.ReactNode; title: string; items: string[] }) =>
  items.length ? (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        {icon}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {items.map((item, i) => (
        <Text key={i} style={styles.item}>• {item}</Text>
      ))}
    </View>
  ) : null;

export default function RecapCard({ recap, loading, error, onRetry }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Sparkles size={18} color={colors.primary} />
        <Text style={styles.label}>Récap de ton coach</Text>
      </View>

      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Ton coach analyse ta séance…</Text>
        </View>
      )}

      {!loading && error && (
        <View>
          <Text style={styles.muted}>{error}</Text>
          {onRetry && (
            <TouchableOpacity onPress={onRetry} style={styles.retry} accessibilityRole="button">
              <Text style={styles.retryText}>Réessayer</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {!loading && recap && (
        <>
          <Text style={styles.headline}>{recap.headline}</Text>
          <Text style={styles.summary}>{recap.summary}</Text>
          <Section icon={<ThumbsUp size={16} color={colors.primary} />} title="Points forts" items={recap.strengths} />
          <Section icon={<Wrench size={16} color={colors.primary} />} title="À améliorer" items={recap.improvements} />
          <Section
            icon={<Target size={16} color={colors.primary} />}
            title="Objectifs de la prochaine séance"
            items={recap.next_targets.map(t => `${t.exercise} : ${t.target}`)}
          />
          {!!recap.recovery_tip && (
            <Section icon={<Moon size={16} color={colors.primary} />} title="Récupération" items={[recap.recovery_tip]} />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 28,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  muted: { fontFamily: fonts.regular, fontSize: 15, color: '#666' },
  headline: { fontFamily: fonts.title, fontSize: 22, color: '#1E1E1E', marginBottom: 6 },
  summary: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: '#333', marginBottom: 6 },
  section: { marginTop: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: '#1E1E1E' },
  item: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: '#444', marginLeft: 4 },
  retry: { marginTop: 10, alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.primary },
  retryText: { fontFamily: fonts.semibold, color: '#FFFFFF' },
});
