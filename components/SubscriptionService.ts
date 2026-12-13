import { supabase } from './SupabaseClient';

export type SubscriptionTier = 'basic' | 'intermediate' | 'premium';

export interface SubscriptionFeatures {
  tier: SubscriptionTier;
  features: {
    basicCounter: boolean;
    aiWorkoutCreation: boolean;
    realtimeCoaching: boolean;
    weeklyPlanning: boolean;
    monthlyPlanning: boolean;
    performanceAnalytics: boolean;
    exerciseLibrary: boolean;
    customExercises: boolean;
  };
}

const SUBSCRIPTION_FEATURES: Record<SubscriptionTier, SubscriptionFeatures> = {
  basic: {
    tier: 'basic',
    features: {
      basicCounter: true,
      aiWorkoutCreation: false,
      realtimeCoaching: false,
      weeklyPlanning: false,
      monthlyPlanning: false,
      performanceAnalytics: false,
      exerciseLibrary: true,
      customExercises: false,
    },
  },
  intermediate: {
    tier: 'intermediate',
    features: {
      basicCounter: true,
      aiWorkoutCreation: true,
      realtimeCoaching: false,
      weeklyPlanning: false,
      monthlyPlanning: false,
      performanceAnalytics: true,
      exerciseLibrary: true,
      customExercises: true,
    },
  },
  premium: {
    tier: 'premium',
    features: {
      basicCounter: true,
      aiWorkoutCreation: true,
      realtimeCoaching: true,
      weeklyPlanning: true,
      monthlyPlanning: true,
      performanceAnalytics: true,
      exerciseLibrary: true,
      customExercises: true,
    },
  },
};

class SubscriptionService {
  private static instance: SubscriptionService;

  private constructor() {}

  public static getInstance(): SubscriptionService {
    if (!SubscriptionService.instance) {
      SubscriptionService.instance = new SubscriptionService();
    }
    return SubscriptionService.instance;
  }

  public async getUserSubscription(userId: string): Promise<SubscriptionFeatures> {
    const { data, error } = await supabase
      .from('subscription_tiers')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      console.error('Error fetching subscription:', error);
      return SUBSCRIPTION_FEATURES.basic;
    }

    if (!data) {
      return SUBSCRIPTION_FEATURES.basic;
    }

    const now = new Date();
    if (data.expires_at && new Date(data.expires_at) < now) {
      await this.deactivateSubscription(data.id);
      return SUBSCRIPTION_FEATURES.basic;
    }

    return SUBSCRIPTION_FEATURES[data.tier_level as SubscriptionTier] || SUBSCRIPTION_FEATURES.basic;
  }

  public async createSubscription(
    userId: string,
    tier: SubscriptionTier,
    expiresAt?: Date
  ): Promise<void> {
    await supabase
      .from('subscription_tiers')
      .update({ is_active: false })
      .eq('user_id', userId)
      .eq('is_active', true);

    const { error } = await supabase
      .from('subscription_tiers')
      .insert({
        user_id: userId,
        tier_level: tier,
        expires_at: expiresAt?.toISOString() || null,
        is_active: true,
      });

    if (error) throw error;
  }

  public async updateSubscription(
    userId: string,
    newTier: SubscriptionTier,
    expiresAt?: Date
  ): Promise<void> {
    await this.createSubscription(userId, newTier, expiresAt);
  }

  private async deactivateSubscription(subscriptionId: string): Promise<void> {
    await supabase
      .from('subscription_tiers')
      .update({ is_active: false })
      .eq('id', subscriptionId);
  }

  public hasFeature(subscription: SubscriptionFeatures, feature: keyof SubscriptionFeatures['features']): boolean {
    return subscription.features[feature];
  }

  public getFeatureDescription(tier: SubscriptionTier): string {
    const features = SUBSCRIPTION_FEATURES[tier];

    if (tier === 'basic') {
      return 'Compteur de répétitions basique pour suivre vos séries et répétitions';
    } else if (tier === 'intermediate') {
      return 'Création de séances par l\'IA + Analyses de performance + Exercices personnalisés';
    } else {
      return 'Coaching adaptatif en temps réel + Planning hebdomadaire/mensuel + Toutes les fonctionnalités';
    }
  }

  public getTierName(tier: SubscriptionTier): string {
    const names: Record<SubscriptionTier, string> = {
      basic: 'Basique',
      intermediate: 'Intermédiaire',
      premium: 'Premium',
    };
    return names[tier];
  }
}

export default SubscriptionService;
