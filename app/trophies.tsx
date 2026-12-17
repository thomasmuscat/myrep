/**
 * Trophées (refonte) : tous les trophées par catégorie, avec leurs 4 niveaux (bronze → platine),
 * et le détail du trophée touché (description, progression).
 */
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { ChevronLeft } from 'lucide-react-native';
import { colors, fonts } from '@/constants/theme';
import { getWorkoutHistory } from '@/components/WorkoutStorage';
import { computeTrophies, type Trophy } from '@/components/TrophySystem';
import { TrophyCategory, TrophyTier } from '@/components/TrophyIcons';
import TrophyBadge from '@/components/TrophyBadge';
import { Card, HeroCard, IconButton, Screen, ScreenTitle, ui } from '@/components/ui/kit';

const TIER: Record<TrophyTier, { label: string; bg: string; edge: string }> = {
  [TrophyTier.BRONZE]: { label: 'Bronze', bg: '#F6E6D8', edge: '#B87333' },
  [TrophyTier.SILVER]: { label: 'Argent', bg: '#EEF0F2', edge: '#9AA0A6' },
  [TrophyTier.GOLD]: { label: 'Or', bg: '#FFF6D6', edge: '#D4AF37' },
  [TrophyTier.PLATINUM]: { label: 'Platine', bg: '#E6F2F5', edge: '#6FA8B8' },
};

const ORDER = [
  TrophyCategory.PROGRESSION,
  TrophyCategory.REPETITIONS,
  TrophyCategory.PERFORMANCE,
  TrophyCategory.CONSISTANCE,
  TrophyCategory.TEMPS,
  TrophyCategory.BOITIER,
];

export default function TrophiesScreen() {
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getWorkoutHistory()
        .then((h) => !cancelled && setTrophies(computeTrophies(h)))
        .catch(() => {})
        .finally(() => !cancelled && setLoading(false));
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const groups = useMemo(() => {
    const known = new Set<string>(ORDER);
    const extra = [...new Set(trophies.map((t) => t.category).filter((c) => !known.has(c)))];
    return [...ORDER, ...extra]
      .map((category) => ({ category, items: trophies.filter((t) => t.category === category) }))
      .filter((g) => g.items.length);
  }, [trophies]);

  const unlocked = trophies.filter((t) => t.isUnlocked);
  const byTier = (tier: TrophyTier) => unlocked.filter((t) => t.tier === tier).length;
  const selected = trophies.find((t) => t.id === picked) ?? trophies.filter((t) => !t.isUnlocked).sort((a, b) => b.progress - a.progress)[0] ?? null;
  const ring = 2 * Math.PI * 32;
  const fraction = trophies.length ? unlocked.length / trophies.length : 0;

  return (
    <Screen>
      <ScreenTitle
        title="Trophées"
        right={
          <IconButton label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
            <ChevronLeft size={20} color={colors.text} />
          </IconButton>
        }
      />

      {loading ? <ActivityIndicator color={colors.primary} /> : null}

      <Card style={styles.summary}>
        <Svg width={76} height={76} accessibilityElementsHidden>
          <Circle cx={38} cy={38} r={32} stroke={colors.primaryTint} strokeWidth={9} fill="none" />
          <Circle
            cx={38} cy={38} r={32} stroke={colors.primary} strokeWidth={9} fill="none" strokeLinecap="round"
            strokeDasharray={`${ring * fraction} ${ring}`} transform="rotate(-90 38 38)"
          />
        </Svg>
        <View style={styles.flex}>
          <Text style={styles.count}>
            {unlocked.length}<Text style={styles.countTotal}> / {trophies.length}</Text>
          </Text>
          <Text style={ui.muted}>
            {[TrophyTier.PLATINUM, TrophyTier.GOLD, TrophyTier.SILVER, TrophyTier.BRONZE]
              .map((t) => ({ t, n: byTier(t) }))
              .filter((x) => x.n > 0)
              .map((x) => `${x.n} ${TIER[x.t].label.toLowerCase()}`)
              .join(' · ') || 'Ton premier trophée t’attend'}
          </Text>
        </View>
      </Card>

      {selected ? (
        <HeroCard style={{ gap: 6 }}>
          <View style={ui.rowBetween}>
            <Text style={styles.selName} numberOfLines={1}>{selected.name}</Text>
            <Text style={[styles.selTier, { color: TIER[selected.tier].edge }]}>
              {TIER[selected.tier].label}{selected.isUnlocked ? ' · débloqué' : ''}
            </Text>
          </View>
          <Text style={ui.heroText}>{selected.description}</Text>
          <View style={styles.selTrack}>
            <View style={[styles.selFill, { width: `${selected.isUnlocked ? 100 : selected.progress}%` }]} />
          </View>
          <Text style={ui.heroText}>
            {selected.isUnlocked
              ? `Débloqué le ${new Date(selected.unlockedAt!).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
              : `${selected.progress} % · encore un effort`}
          </Text>
        </HeroCard>
      ) : null}

      {groups.map((g) => (
        <Card key={g.category}>
          <View style={ui.rowBetween}>
            <Text style={[ui.cardTitle, { fontSize: 15 }]}>{g.category}</Text>
            {g.category === TrophyCategory.BOITIER ? <Text style={styles.newTag}>NOUVEAU</Text> : null}
          </View>
          <View style={styles.grid}>
            {g.items.map((t) => {
              const tier = TIER[t.tier];
              const on = selected?.id === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.item, on && styles.itemOn]}
                  onPress={() => setPicked(t.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.name}, ${tier.label}, ${t.isUnlocked ? 'débloqué' : `${t.progress} %`}`}
                >
                  <View style={[styles.medal, { backgroundColor: t.isUnlocked ? tier.bg : colors.background, borderColor: t.isUnlocked ? tier.edge : colors.borderStrong, opacity: t.isUnlocked ? 1 : 0.7 }]}>
                    <TrophyBadge category={t.category} tier={t.tier} size={22} />
                  </View>
                  <Text style={[styles.itemName, !t.isUnlocked && { color: colors.textSecondary }]} numberOfLines={2}>{t.name}</Text>
                  {!t.isUnlocked ? (
                    <View style={styles.miniTrack}><View style={[styles.miniFill, { width: `${t.progress}%` }]} /></View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  count: { fontFamily: fonts.bold, fontSize: 28, color: colors.text },
  countTotal: { fontFamily: fonts.semibold, fontSize: 16, color: colors.textSecondary },
  selName: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  selTier: { fontFamily: fonts.bold, fontSize: 12 },
  selTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 4 },
  selFill: { height: 6, backgroundColor: colors.sage[0] },
  newTag: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.6, color: colors.primaryDark, backgroundColor: colors.primaryTint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  item: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 0, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  itemOn: { borderColor: colors.primary },
  medal: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  itemName: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 13, color: colors.text, textAlign: 'center' },
  miniTrack: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.primaryTint, overflow: 'hidden' },
  miniFill: { height: 4, backgroundColor: colors.primary },
});
