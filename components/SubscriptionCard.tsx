import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Check, Lock, Crown } from 'lucide-react-native';
import { SubscriptionFeatures, SubscriptionTier } from './SubscriptionService';

interface SubscriptionCardProps {
  subscription: SubscriptionFeatures;
  onUpgrade?: () => void;
}

export default function SubscriptionCard({ subscription, onUpgrade }: SubscriptionCardProps) {
  const getTierColor = (tier: SubscriptionTier) => {
    switch (tier) {
      case 'basic':
        return '#999';
      case 'intermediate':
        return '#4A90E2';
      case 'premium':
        return '#FFD700';
      default:
        return '#999';
    }
  };

  const getTierIcon = (tier: SubscriptionTier) => {
    if (tier === 'premium') {
      return <Crown size={24} color="#FFD700" />;
    }
    return null;
  };

  const getTierName = (tier: SubscriptionTier) => {
    switch (tier) {
      case 'basic':
        return 'Basique';
      case 'intermediate':
        return 'Intermédiaire';
      case 'premium':
        return 'Premium';
      default:
        return 'Basique';
    }
  };

  const features = [
    {
      key: 'basicCounter',
      label: 'Compteur de répétitions',
      description: 'Suivez vos séries et répétitions',
    },
    {
      key: 'exerciseLibrary',
      label: 'Bibliothèque d\'exercices',
      description: 'Accès aux exercices prédéfinis',
    },
    {
      key: 'aiWorkoutCreation',
      label: 'Création par IA',
      description: 'Générez des programmes personnalisés',
    },
    {
      key: 'performanceAnalytics',
      label: 'Analyses de performance',
      description: 'Suivez votre progression détaillée',
    },
    {
      key: 'customExercises',
      label: 'Exercices personnalisés',
      description: 'Créez vos propres exercices',
    },
    {
      key: 'realtimeCoaching',
      label: 'Coaching en temps réel',
      description: 'Ajustements pendant la séance',
    },
    {
      key: 'weeklyPlanning',
      label: 'Planning hebdomadaire',
      description: 'Organisez votre semaine',
    },
    {
      key: 'monthlyPlanning',
      label: 'Planning mensuel',
      description: 'Planifiez sur le long terme',
    },
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.tierBadge, { backgroundColor: getTierColor(subscription.tier) + '20' }]}>
        {getTierIcon(subscription.tier)}
        <Text style={[styles.tierName, { color: getTierColor(subscription.tier) }]}>
          Abonnement {getTierName(subscription.tier)}
        </Text>
      </View>

      <View style={styles.featuresContainer}>
        {features.map((feature) => {
          const isEnabled = subscription.features[feature.key as keyof typeof subscription.features];
          return (
            <View key={feature.key} style={styles.featureItem}>
              <View style={styles.featureIcon}>
                {isEnabled ? (
                  <Check size={20} color="#4CD964" />
                ) : (
                  <Lock size={20} color="#999" />
                )}
              </View>
              <View style={styles.featureContent}>
                <Text style={[styles.featureLabel, !isEnabled && styles.featureLabelDisabled]}>
                  {feature.label}
                </Text>
                <Text style={styles.featureDescription}>{feature.description}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {subscription.tier !== 'premium' && onUpgrade && (
        <TouchableOpacity style={styles.upgradeButton} onPress={onUpgrade}>
          <Crown size={20} color="#fff" />
          <Text style={styles.upgradeButtonText}>
            Passer à {subscription.tier === 'basic' ? 'Intermédiaire' : 'Premium'}
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.tierComparison}>
        <Text style={styles.comparisonTitle}>Niveaux d'abonnement</Text>
        <View style={styles.comparisonRow}>
          <View style={styles.comparisonTier}>
            <Text style={styles.comparisonTierName}>Basique</Text>
            <Text style={styles.comparisonTierPrice}>Gratuit</Text>
          </View>
          <View style={styles.comparisonTier}>
            <Text style={styles.comparisonTierName}>Intermédiaire</Text>
            <Text style={styles.comparisonTierPrice}>9.99€/mois</Text>
          </View>
          <View style={styles.comparisonTier}>
            <Text style={styles.comparisonTierName}>Premium</Text>
            <Text style={styles.comparisonTierPrice}>19.99€/mois</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
  },
  tierName: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  featuresContainer: {
    marginBottom: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  featureIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureContent: {
    flex: 1,
  },
  featureLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  featureLabelDisabled: {
    color: '#999',
  },
  featureDescription: {
    fontSize: 13,
    color: '#666',
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#648564',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  upgradeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  tierComparison: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 20,
  },
  comparisonTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
  },
  comparisonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  comparisonTier: {
    flex: 1,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  comparisonTierName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  comparisonTierPrice: {
    fontSize: 12,
    color: '#666',
  },
});
