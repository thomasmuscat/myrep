/**
 * Briques visuelles de la refonte MyRep (même DA : fond clair, titres Ibrand, cartes blanches,
 * cartes vert foncé en dégradé, accents sauge). Toutes les pages à onglets s'en servent pour
 * avoir le même rythme et laisser la place à la barre de navigation flottante.
 */
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, heroGradient, radius } from '../../constants/theme';

/** Place laissée sous le contenu pour la barre de navigation flottante. */
export const TAB_BAR_SPACE = 130;

export function Screen({
  children,
  refreshing,
  onRefresh,
  scroll = true,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function ScreenTitle({ title, kicker, right }: { title: string; kicker?: string; right?: ReactNode }) {
  return (
    <View style={styles.titleRow}>
      <View style={styles.flex}>
        {kicker ? <Text style={styles.kickerMuted}>{kicker}</Text> : null}
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, onPress, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; tint?: boolean }) {
  const base = [styles.card, tint && styles.cardTint, style];
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={base} accessibilityRole="button">
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={base}>{children}</View>;
}

export function HeroCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient colors={heroGradient} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={[styles.hero, style]}>
      {children}
    </LinearGradient>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={styles.link}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            style={[styles.segmentItem, on && styles.segmentOn]}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Tile({ value, unit, label, dark }: { value: string | number; unit?: string; label: string; dark?: boolean }) {
  return (
    <View style={[styles.tile, dark && styles.tileDark]}>
      <Text style={[styles.tileValue, dark && styles.onDark]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={[styles.tileUnit, dark && styles.onDarkMuted]}>{unit}</Text> : null}
      </Text>
      <Text style={[styles.tileLabel, dark && styles.onDarkMuted]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

export function IconButton({ children, onPress, label }: { children: ReactNode; onPress: () => void; label: string }) {
  return (
    <TouchableOpacity style={styles.iconButton} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {children}
    </TouchableOpacity>
  );
}

export const ui = StyleSheet.create({
  kicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.sage[2] },
  heroTitle: { fontFamily: fonts.title, fontSize: 26, color: '#fff' },
  heroText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.sage[2] },
  heroPill: {
    fontFamily: fonts.semibold, fontSize: 12, color: colors.primaryTint, backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, overflow: 'hidden',
  },
  heroInset: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  primaryButton: { height: 50, borderRadius: 14, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryButtonText: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tiles: { flexDirection: 'row', gap: 10 },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: '#fff', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
  chipTextOn: { color: '#fff' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.primaryTint, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: TAB_BAR_SPACE, gap: 16 },
  flex: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kickerMuted: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, textTransform: 'capitalize' },
  title: { fontFamily: fonts.title, fontSize: 32, color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 10 },
  cardTint: { backgroundColor: colors.primaryTint },
  hero: { borderRadius: 22, padding: 18, gap: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { fontFamily: fonts.title, fontSize: 20, color: colors.text },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primaryDark },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#E8ECE8' },
  segmentItem: { flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentOn: { backgroundColor: '#fff' },
  segmentText: { fontFamily: fonts.bold, fontSize: 14, color: '#4B5563' },
  segmentTextOn: { color: colors.primaryDeep },
  tile: { flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.surface },
  tileDark: { backgroundColor: 'rgba(255,255,255,0.08)' },
  tileValue: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  tileUnit: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textSecondary },
  tileLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  onDark: { color: '#fff' },
  onDarkMuted: { color: colors.sage[2] },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
