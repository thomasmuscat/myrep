import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Trophy, Flame, Target } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { getMPIRankings, getUserRank, type MPIRanking } from '../../components/MPICalculationService';
import { getCurrentUser } from '../../components/SupabaseAuthService';

export default function MPIRankingsScreen() {
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'weekly' | 'monthly' | 'all_time'>('all_time');
  const [selectedCategory, setSelectedCategory] = useState<'overall' | 'age_group' | 'weight_class'>('overall');
  const [rankings, setRankings] = useState<MPIRanking[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userRank, setUserRank] = useState<{ rank: number; totalUsers: number; percentile: number } | null>(null);

  const loadRankings = async () => {
    try {
      setLoading(true);
      const user = await getCurrentUser();
      if (!user) return;

      setCurrentUserId(user.id);

      const [rankingsData, userRankData] = await Promise.all([
        getMPIRankings(selectedPeriod, selectedCategory, undefined, 50),
        getUserRank(user.id, selectedPeriod, selectedCategory)
      ]);

      setRankings(rankingsData);
      setUserRank(userRankData);
    } catch (error) {
      console.error('Error loading rankings:', error);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    // Chargement asynchrone (l'indicateur de chargement est activé immédiatement).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadRankings();
  // Intentionnel : rechargement à chaque changement de période ou de catégorie.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPeriod, selectedCategory]);



  const getMedalColor = (position: number) => {
    if (position === 1) return '#FFD700'; // Gold
    if (position === 2) return '#C0C0C0'; // Silver
    if (position === 3) return '#CD7F32'; // Bronze
    return '#648564';
  };

  const getMedalEmoji = (position: number) => {
    if (position === 1) return '🥇';
    if (position === 2) return '🥈';
    if (position === 3) return '🥉';
    return `#${position}`;
  };

  const periods = [
    { value: 'weekly', label: 'Semaine' },
    { value: 'monthly', label: 'Mois' },
    { value: 'all_time', label: 'All-Time' }
  ] as const;

  const categories = [
    { value: 'overall', label: 'Global', icon: Trophy },
    { value: 'age_group', label: 'Âge', icon: Target },
    { value: 'weight_class', label: 'Poids', icon: Flame }
  ] as const;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#1a1a1a" strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Classement MPI</Text>
          <Text style={styles.headerSubtitle}>Top performances globales</Text>
        </View>
      </View>

      {/* User Rank Card */}
      {userRank && (
        <Animated.View entering={FadeInDown.duration(400)} style={styles.userRankCard}>
          <LinearGradient
            colors={['#1a1a2e', '#16213e']}
            style={styles.userRankGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.userRankLabel}>Votre Position</Text>
            <View style={styles.userRankStats}>
              <Text style={styles.userRankPosition}>#{userRank.rank}</Text>
              <Text style={styles.userRankSeparator}>/</Text>
              <Text style={styles.userRankTotal}>{userRank.totalUsers}</Text>
            </View>
            <Text style={styles.userRankPercentile}>Top {100 - userRank.percentile}%</Text>
          </LinearGradient>
        </Animated.View>
      )}

      {/* Period Selector */}
      <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.selectorSection}>
        <Text style={styles.selectorLabel}>Période</Text>
        <View style={styles.periodSelector}>
          {periods.map((period) => (
            <TouchableOpacity
              key={period.value}
              style={[
                styles.periodButton,
                selectedPeriod === period.value && styles.periodButtonActive
              ]}
              onPress={() => setSelectedPeriod(period.value)}
            >
              <Text
                style={[
                  styles.periodButtonText,
                  selectedPeriod === period.value && styles.periodButtonTextActive
                ]}
              >
                {period.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Animated.View>

      {/* Category Selector */}
      <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.selectorSection}>
        <Text style={styles.selectorLabel}>Catégorie</Text>
        <View style={styles.categorySelector}>
          {categories.map((category) => {
            const Icon = category.icon;
            return (
              <TouchableOpacity
                key={category.value}
                style={[
                  styles.categoryButton,
                  selectedCategory === category.value && styles.categoryButtonActive
                ]}
                onPress={() => setSelectedCategory(category.value)}
              >
                <Icon
                  size={18}
                  color={selectedCategory === category.value ? '#648564' : '#888'}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.categoryButtonText,
                    selectedCategory === category.value && styles.categoryButtonTextActive
                  ]}
                >
                  {category.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      {/* Rankings List */}
      <ScrollView
        style={styles.rankingsList}
        contentContainerStyle={styles.rankingsContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#648564" />
            <Text style={styles.loadingText}>Chargement du classement...</Text>
          </View>
        ) : rankings.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              Aucun classement disponible pour cette période
            </Text>
          </View>
        ) : (
          rankings.map((ranking, index) => {
            const isCurrentUser = ranking.userId === currentUserId;
            return (
              <Animated.View
                key={`${ranking.userId}-${ranking.rankPosition}`}
                entering={FadeInDown.delay(200 + index * 30).duration(400)}
                style={[
                  styles.rankingCard,
                  isCurrentUser && styles.rankingCardHighlight
                ]}
              >
                <View
                  style={[
                    styles.rankingPosition,
                    { backgroundColor: getMedalColor(ranking.rankPosition) }
                  ]}
                >
                  <Text style={styles.rankingPositionText}>
                    {ranking.rankPosition <= 3 ? getMedalEmoji(ranking.rankPosition) : ranking.rankPosition}
                  </Text>
                </View>

                <View style={styles.rankingInfo}>
                  <Text style={styles.rankingName} numberOfLines={1}>
                    {isCurrentUser ? 'Vous' : `Athlète ${ranking.userId.slice(0, 8)}`}
                  </Text>
                  {ranking.categoryValue && (
                    <Text style={styles.rankingCategory}>{ranking.categoryValue}</Text>
                  )}
                </View>

                <View style={styles.rankingScore}>
                  <Text style={styles.rankingScoreValue}>{ranking.mpiScore.toFixed(2)}</Text>
                  <Text style={styles.rankingScoreLabel}>MPI</Text>
                </View>
              </Animated.View>
            );
          })
        )}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: 'Ibrand',
    fontSize: 24,
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    marginTop: 2,
  },
  userRankCard: {
    margin: 16,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  userRankGradient: {
    padding: 20,
    alignItems: 'center',
  },
  userRankLabel: {
    fontSize: 13,
    color: '#aaa',
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  userRankStats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  userRankPosition: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFD700',
  },
  userRankSeparator: {
    fontSize: 28,
    fontWeight: '600',
    color: '#666',
    marginHorizontal: 8,
  },
  userRankTotal: {
    fontSize: 28,
    fontWeight: '700',
    color: '#aaa',
  },
  userRankPercentile: {
    fontSize: 15,
    color: '#06D6A0',
    fontWeight: '700',
  },
  selectorSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  selectorLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  periodSelector: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  periodButtonActive: {
    backgroundColor: '#648564',
  },
  periodButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#888',
  },
  periodButtonTextActive: {
    color: '#fff',
  },
  categorySelector: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 6,
  },
  categoryButtonActive: {
    backgroundColor: '#f0f7f0',
  },
  categoryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888',
  },
  categoryButtonTextActive: {
    color: '#648564',
  },
  rankingsList: {
    flex: 1,
  },
  rankingsContent: {
    padding: 16,
    paddingTop: 0,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  rankingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  rankingCardHighlight: {
    borderWidth: 2,
    borderColor: '#648564',
    shadowOpacity: 0.12,
  },
  rankingPosition: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  rankingPositionText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
  },
  rankingInfo: {
    flex: 1,
  },
  rankingName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 2,
  },
  rankingCategory: {
    fontSize: 12,
    color: '#888',
    fontWeight: '500',
  },
  rankingScore: {
    alignItems: 'flex-end',
  },
  rankingScoreValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#648564',
  },
  rankingScoreLabel: {
    fontSize: 11,
    color: '#888',
    fontWeight: '600',
    marginTop: 2,
  },
  bottomSpacer: {
    height: 40,
  },
});
