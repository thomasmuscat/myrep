/**
 * Abonnements IA — LECTURE SEULE côté application.
 *
 * L'abonnement gratuit est créé automatiquement par la base à l'inscription
 * (trigger `handle_new_user`) et seul le serveur peut modifier un abonnement ou un quota.
 * Le jour où le paiement sera intégré (RevenueCat / App Store / Google Play), c'est le
 * serveur qui activera l'offre payante après confirmation de l'achat.
 */
import { supabase } from './SupabaseClient';

export interface AISubscriptionPlan {
  id: string;
  name: string;
  display_name: string;
  description: string;
  price_monthly: number;
  features: string[];
  max_ai_calls_per_month: number;
  /** Premium : conseil après chaque série. */
  has_series_feedback: boolean;
  /** Coach et Premium : récap IA de fin de séance. */
  has_session_recap: boolean;
  /** Coach et Premium : coach IA et programmes. */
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

export type AIFeature = 'series_feedback' | 'session_recap' | 'session_generation' | 'advanced_analytics';

/** Formule minimale qui inclut chaque fonctionnalité. */
const REQUIRED_PLAN: Record<AIFeature, string> = {
  series_feedback: 'Premium',
  session_recap: 'Coach',
  session_generation: 'Coach',
  advanced_analytics: 'Coach',
};

const currentUserId = async () => (await supabase.auth.getSession()).data.session?.user.id ?? null;

class AISubscriptionService {
  async getAvailablePlans(): Promise<AISubscriptionPlan[]> {
    const { data, error } = await supabase
      .from('ai_subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('price_monthly', { ascending: true });
    if (error) console.error('[Abonnement] offres', error.message);
    return data ?? [];
  }

  async getUserSubscription(): Promise<UserAISubscription | null> {
    const userId = await currentUserId();
    if (!userId) return null;

    const { data, error } = await supabase
      .from('user_ai_subscriptions')
      .select('*, plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (*)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('[Abonnement] lecture', error.message);
      return null;
    }
    return data ? { ...data, plan: data.plan as unknown as AISubscriptionPlan } : null;
  }

  /** Indique si une fonctionnalité IA est utilisable (le serveur revérifie à chaque appel). */
  async canUseAI(feature: AIFeature): Promise<{ allowed: boolean; reason?: string; remainingCalls?: number }> {
    const subscription = await this.getUserSubscription();
    const plan = subscription?.plan;
    if (!subscription || !plan) return { allowed: false, reason: 'Aucun abonnement actif' };

    const included = {
      series_feedback: plan.has_series_feedback,
      session_recap: plan.has_session_recap,
      session_generation: plan.has_session_generation,
      advanced_analytics: plan.has_advanced_analytics,
    }[feature];
    if (!included) {
      return { allowed: false, reason: `Cette fonctionnalité est incluse dans la formule ${REQUIRED_PLAN[feature]}` };
    }

    const remainingCalls = Math.max(0, plan.max_ai_calls_per_month - subscription.ai_calls_this_month);
    if (remainingCalls === 0) {
      return { allowed: false, reason: 'Limite mensuelle atteinte.', remainingCalls };
    }
    return { allowed: true, remainingCalls };
  }

  /** Fonctionnalités IA incluses dans la formule active (une seule lecture). */
  async getFeatures(): Promise<Record<AIFeature, boolean>> {
    const subscription = await this.getUserSubscription();
    const plan = subscription?.plan;
    const hasCalls = !!plan && subscription!.ai_calls_this_month < plan.max_ai_calls_per_month;
    return {
      series_feedback: hasCalls && !!plan?.has_series_feedback,
      session_recap: hasCalls && !!plan?.has_session_recap,
      session_generation: hasCalls && !!plan?.has_session_generation,
      advanced_analytics: !!plan?.has_advanced_analytics,
    };
  }

  async getRemainingCalls(): Promise<number> {
    const subscription = await this.getUserSubscription();
    if (!subscription?.plan) return 0;
    return Math.max(0, subscription.plan.max_ai_calls_per_month - subscription.ai_calls_this_month);
  }
}

export const aiSubscriptionService = new AISubscriptionService();
