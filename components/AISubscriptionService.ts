import { supabase } from './SupabaseClient';

export interface AISubscriptionPlan {
  id: string;
  name: string;
  display_name: string;
  description: string;
  price_monthly: number;
  features: string[];
  max_ai_calls_per_month: number;
  has_series_feedback: boolean;
  has_session_generation: boolean;
  has_advanced_analytics: boolean;
}

export interface UserAISubscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: 'active' | 'cancelled' | 'expired';
  started_at: string;
  expires_at: string | null;
  ai_calls_this_month: number;
  plan?: AISubscriptionPlan;
}

class AISubscriptionService {
  async getAvailablePlans(): Promise<AISubscriptionPlan[]> {
    try {
      const { data, error } = await supabase
        .from('ai_subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('price_monthly', { ascending: true });

      if (error) {
        console.error('Error fetching plans:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error getting available plans:', error);
      return [];
    }
  }

  async getUserSubscription(): Promise<UserAISubscription | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('❌ Pas d\'utilisateur connecté');
        return null;
      }

      console.log('👤 Récupération abonnement pour user:', user.id);

      const { data, error } = await supabase
        .from('user_ai_subscriptions')
        .select(`
          *,
          plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (*)
        `)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('❌ Error fetching user subscription:', error);
        return null;
      }

      if (!data) {
        console.log('⚠️ Aucun abonnement trouvé, création d\'un abonnement gratuit...');
        const created = await this.createFreeSubscription();
        if (created) {
          return this.getUserSubscription();
        }
        return null;
      }

      console.log('✅ Abonnement récupéré:', {
        plan: data.plan?.name,
        display: data.plan?.display_name,
        status: data.status,
        calls: data.ai_calls_this_month,
        maxCalls: data.plan?.max_ai_calls_per_month
      });

      return {
        ...data,
        plan: data.plan as unknown as AISubscriptionPlan,
      };
    } catch (error) {
      console.error('❌ Error getting user subscription:', error);
      return null;
    }
  }

  async createFreeSubscription(): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data: freePlan } = await supabase
        .from('ai_subscription_plans')
        .select('id')
        .eq('name', 'free')
        .single();

      if (!freePlan) return false;

      const { error } = await supabase
        .from('user_ai_subscriptions')
        .insert({
          user_id: user.id,
          plan_id: freePlan.id,
          status: 'active',
        });

      return !error;
    } catch (error) {
      console.error('Error creating free subscription:', error);
      return false;
    }
  }

  async switchPlan(planName: string): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data: newPlan } = await supabase
        .from('ai_subscription_plans')
        .select('id, name, display_name')
        .eq('name', planName)
        .single();

      if (!newPlan) {
        console.error('Plan not found:', planName);
        return false;
      }

      console.log('🔄 Changement vers:', newPlan);

      const { error: cancelError } = await supabase
        .from('user_ai_subscriptions')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('status', 'active');

      if (cancelError) {
        console.error('Error cancelling old subscription:', cancelError);
      }

      const expiresAt = planName === 'free'
        ? null
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const { error } = await supabase
        .from('user_ai_subscriptions')
        .insert({
          user_id: user.id,
          plan_id: newPlan.id,
          status: 'active',
          expires_at: expiresAt,
          ai_calls_this_month: 0,
          started_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error('Error creating new subscription:', error);
        return false;
      }

      console.log('✅ Abonnement changé avec succès');
      return true;
    } catch (error) {
      console.error('Error switching plan:', error);
      return false;
    }
  }

  async canUseAI(feature: 'series_feedback' | 'session_generation' | 'advanced_analytics'): Promise<{
    allowed: boolean;
    reason?: string;
    remainingCalls?: number;
  }> {
    try {
      console.log(`🔍 canUseAI appelé pour: ${feature}`);
      const subscription = await this.getUserSubscription();

      if (!subscription || !subscription.plan) {
        console.log('❌ Pas d\'abonnement ou de plan');
        return { allowed: false, reason: 'Aucun abonnement actif' };
      }

      console.log(`📊 Plan actuel: ${subscription.plan.name}`);
      console.log(`📊 Features:`, {
        has_session_generation: subscription.plan.has_session_generation,
        has_series_feedback: subscription.plan.has_series_feedback,
        has_advanced_analytics: subscription.plan.has_advanced_analytics,
      });

      const featureMap = {
        series_feedback: subscription.plan.has_series_feedback,
        session_generation: subscription.plan.has_session_generation,
        advanced_analytics: subscription.plan.has_advanced_analytics,
      };

      const hasFeature = featureMap[feature];
      console.log(`🎯 Feature '${feature}' disponible:`, hasFeature);

      if (!hasFeature) {
        const reason = `Cette fonctionnalité nécessite un abonnement ${subscription.plan.name === 'free' ? 'Pro' : 'Premium'}`;
        console.log(`❌ Accès refusé:`, reason);
        return {
          allowed: false,
          reason
        };
      }

      const remaining = subscription.plan.max_ai_calls_per_month - subscription.ai_calls_this_month;
      console.log(`📞 Appels restants: ${remaining}/${subscription.plan.max_ai_calls_per_month}`);

      if (remaining <= 0) {
        return {
          allowed: false,
          reason: 'Limite mensuelle atteinte. Passez à un plan supérieur pour plus d\'analyses.',
          remainingCalls: 0
        };
      }

      console.log(`✅ Accès autorisé avec ${remaining} appels restants`);
      return {
        allowed: true,
        remainingCalls: remaining
      };
    } catch (error) {
      console.error('Error checking AI access:', error);
      return { allowed: false, reason: 'Erreur de vérification' };
    }
  }

  async incrementAICallCounter(): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc('increment_ai_call_counter', {
        p_user_id: user.id
      });

      return data === true && !error;
    } catch (error) {
      console.error('Error incrementing AI call counter:', error);
      return false;
    }
  }

  async getRemainingCalls(): Promise<number> {
    try {
      const subscription = await this.getUserSubscription();

      if (!subscription || !subscription.plan) {
        return 0;
      }

      return Math.max(
        0,
        subscription.plan.max_ai_calls_per_month - subscription.ai_calls_this_month
      );
    } catch (error) {
      console.error('Error getting remaining calls:', error);
      return 0;
    }
  }
}

export const aiSubscriptionService = new AISubscriptionService();
