import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal } from 'react-native';
import { User, Settings, Bell, Shield, CircleHelp as HelpCircle, LogOut, ChevronRight, Moon, Mail, Lock, X, Sparkles, Check, Pencil } from 'lucide-react-native';
import { colors, fonts } from '@/constants/theme';
import { Card, HeroCard, IconButton, Screen, Tile, ui } from '@/components/ui/kit';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import * as Linking from 'expo-linking';
import { getCurrentUser, signOut } from '../../components/SupabaseAuthService';
import { getProfile } from '../../components/SupabaseProfileService';
import { getUserTrophies, Trophy as TrophyType } from '../../components/TrophySystem';
import TrophyBadge from '../../components/TrophyBadge';
import DeviceAndSessionCard from '../../components/profile/DeviceAndSessionCard';
import { aiSubscriptionService, AISubscriptionPlan, UserAISubscription } from '../../components/AISubscriptionService';
import { getWorkoutHistory } from '../../components/WorkoutStorage';
import { summarizeHistory } from '../../components/WorkoutMetrics';

/** Couleurs des niveaux de trophée (mêmes que l'écran Trophées). */
const TIER_COLORS: Record<string, { bg: string; edge: string }> = {
  Bronze: { bg: '#F6E6D8', edge: '#B87333' },
  Silver: { bg: '#EEF0F2', edge: '#9AA0A6' },
  Gold: { bg: '#FFF6D6', edge: '#D4AF37' },
  Platinum: { bg: '#E6F2F5', edge: '#6FA8B8' },
};

// Interface pour les données du profil utilisateur
interface UserProfile {
  uid: string;
  name: string;
  email: string;
  age?: number;
  weight?: number;
  height?: number;
  level?: string;
  goal?: string;
  createdAt?: string;
}

export default function ProfileScreen() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [trophies, setTrophies] = useState<TrophyType[]>([]);
  const [unlockedTrophies, setUnlockedTrophies] = useState<TrophyType[]>([]);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<AISubscriptionPlan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<UserAISubscription | null>(null);
  const [remainingCalls, setRemainingCalls] = useState<number>(0);
  const [activity, setActivity] = useState({ reps: 0, workouts: 0 });

  // Rechargé à chaque affichage : les modifications faites dans « Modifier le profil »
  // apparaissent désormais immédiatement au retour sur cet écran.
  useFocusEffect(
    useCallback(() => {
    const loadUserProfile = async () => {
      try {
        const user = await getCurrentUser();

        if (user) {
          const profile = await getProfile(user.id);

          if (profile) {
            setUserProfile({
              uid: user.id,
              name: profile.full_name || '',
              email: profile.email || '',
              age: profile.age || 0,
              weight: profile.weight || 0,
              height: profile.height || 0,
              level: profile.fitness_level || '',
              goal: profile.goals?.[0] || '',
              createdAt: profile.created_at
            });
          }

          // Chiffres réels issus de l'historique (remplacent les valeurs codées en dur « 12 540 » et « 8 »).
          const summary = summarizeHistory(await getWorkoutHistory());
          setActivity({ reps: summary.reps, workouts: summary.workouts });
        }
      } catch (error) {
        console.error('Erreur lors du chargement du profil:', error);
      } finally {
      }
    };

    loadUserProfile();
    }, [])
  );
  
  // Charger les trophées de l'utilisateur
  const loadTrophies = useCallback(async () => {
    try {
      // Une seule lecture de l'historique : les trophées en sont déduits.
      const allTrophies = await getUserTrophies();
      setTrophies(allTrophies);
      setUnlockedTrophies(allTrophies.filter(t => t.isUnlocked));
    } catch (error) {
      console.error('Erreur lors du chargement des trophées:', error);
    }
  }, []);
  
  const loadSubscriptionData = async () => {
    try {

      const plans = await aiSubscriptionService.getAvailablePlans();
      setAvailablePlans(plans);

      const subscription = await aiSubscriptionService.getUserSubscription();
      setCurrentSubscription(subscription);

      const remaining = await aiSubscriptionService.getRemainingCalls();
      setRemainingCalls(remaining);
    } catch (error) {
      console.error('Error loading subscription data:', error);
    }
  };

  // Recharger les trophées à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadTrophies();
      loadSubscriptionData();
    }, [loadTrophies])
  );


  const handleSelectPlan = async (planName: string) => {
    const plan = availablePlans.find(p => p.name === planName);

    // Aucun paiement n'est encore intégré (ni App Store / Google Play, ni Stripe) :
    // l'ancien code activait Pro ou Premium gratuitement, sans transaction.
    if (plan && Number(plan.price_monthly) > 0) {
      Alert.alert(
        `${plan.display_name} — bientôt disponible`,
        'Le paiement des abonnements sera disponible prochainement. Vous conservez en attendant l\'accès gratuit.'
      );
      return;
    }

    if (plan && plan.id === currentSubscription?.plan_id) {
      Alert.alert(plan.display_name, 'C\'est déjà votre offre actuelle.');
      return;
    }
    Alert.alert('Abonnement', 'Le changement d\'offre sera possible dès que le paiement sera intégré.');
  };
  
  // Données par défaut si aucun profil n'est trouvé
  const displayName = userProfile?.name || 'Athlète';
  const defaultUserInfo = {
    name: displayName,
    email: userProfile?.email || '',
    joinDate: userProfile?.createdAt
      ? `Membre depuis ${new Date(userProfile.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
      : '',
    initials: displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || 'A',
  };
  
  // Obtenir le libellé du niveau
  const getLevelLabel = (levelValue: string): string => {
    switch (levelValue) {
      case 'debutant': return 'Débutant';
      case 'intermediaire': return 'Intermédiaire';
      case 'confirme': return 'Confirmé';
      default: return levelValue;
    }
  };
  
  // Obtenir le libellé de l'objectif
  const getGoalLabel = (goalValue: string): string => {
    switch (goalValue) {
      case 'force': return 'Force';
      case 'masse': return 'Prise de masse';
      case 'tonicite': return 'Tonicité';
      case 'endurance': return 'Endurance';
      case 'explosivite': return 'Explosivité';
      case 'perte': return 'Perte de poids';
      default: return goalValue;
    }
  };
  
  // Naviguer vers l'écran d'édition du profil
  const handleEditProfile = () => {
    console.log('🔵 Navigation vers édition du profil');
    router.push('/profile/edit');
  };

  // Naviguer vers l'écran de modification de l'email
  const handleChangeEmail = () => {
    console.log('🔵 Navigation vers modification email');
    router.push('/profile/change-email');
  };

  // Naviguer vers l'écran de modification du mot de passe
  const handleChangePassword = () => {
    console.log('🔵 Navigation vers modification mot de passe');
    router.push('/profile/change-password');
  };
  
  // Déconnexion
  const handleLogout = async () => {
    console.log('🔴 handleLogout appelé');
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnexion',
          style: 'destructive',
          onPress: async () => {
            console.log('🔴 Bouton Déconnexion cliqué');
            try {
              console.log('🔴 Appel de signOut...');
              await signOut();
              console.log('🔴 signOut réussi, navigation...');
              setTimeout(() => {
                router.dismissAll();
                router.replace('/auth');
                console.log('🔴 Navigation effectuée');
              }, 300);
            } catch (error) {
              console.error('🔴 Erreur lors de la déconnexion:', error);
            }
          }
        }
      ]
    );
  };
  
  interface MenuItem {
    title: string;
    icon: string;
    color: string;
    action?: () => void;
    badge?: string;
    toggle?: boolean;
    value?: boolean;
    onToggle?: (value: boolean) => void;
  }

  const menuItems: MenuItem[] = [
    {
      title: 'Paramètres du compte',
      icon: 'User',
      color: '#648564',
      action: handleEditProfile
    },
    {
      title: 'Abonnement IA',
      icon: 'Sparkles',
      color: '#FF9500',
      action: () => setShowSubscriptionModal(true),
      badge: currentSubscription?.plan?.display_name
    },
    {
      title: 'Modifier l\'email',
      icon: 'Mail',
      color: '#007AFF',
      action: handleChangeEmail
    },
    {
      title: 'Modifier le mot de passe',
      icon: 'Lock',
      color: '#5856D6',
      action: handleChangePassword
    },
    // « Notifications », « Mode sombre » et « Confidentialité » ont été retirés : ils n'avaient
    // aucun effet (pas de SDK de notifications, pas de thème sombre, simple alerte « à venir »).
    {
      title: 'Aide & Support',
      icon: 'HelpCircle',
      color: '#FF2D55',
      action: () => Linking.openURL('mailto:support@myrep.com?subject=MyRep%20-%20Aide')
    },
    { 
      title: 'Déconnexion', 
      icon: 'LogOut', 
      color: '#8E8E93',
      action: handleLogout
    },
  ];
  
  // Render the appropriate icon
  const renderIcon = (iconName: string, color: string) => {
    switch (iconName) {
      case 'User':
        return <User size={22} color={color} />;
      case 'Sparkles':
        return <Sparkles size={22} color={color} />;
      case 'Mail':
        return <Mail size={22} color={color} />;
      case 'Lock':
        return <Lock size={22} color={color} />;
      case 'Bell':
        return <Bell size={22} color={color} />;
      case 'Moon':
        return <Moon size={22} color={color} />;
      case 'Shield':
        return <Shield size={22} color={color} />;
      case 'HelpCircle':
        return <HelpCircle size={22} color={color} />;
      case 'LogOut':
        return <LogOut size={22} color={color} />;
      default:
        return <Settings size={22} color={color} />;
    }
  };

  const recentUnlocked = [...unlockedTrophies]
    .sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''))
    .slice(0, 4);
  const plan = currentSubscription?.plan;
  const subtitle = [
    userProfile?.level ? getLevelLabel(userProfile.level) : null,
    userProfile?.goal ? `objectif ${getGoalLabel(userProfile.goal).toLowerCase()}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <Screen>
        <View style={styles.head}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{defaultUserInfo.initials}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1} accessibilityRole="header">{defaultUserInfo.name}</Text>
            <Text style={ui.muted} numberOfLines={1}>{subtitle || defaultUserInfo.email}</Text>
            {defaultUserInfo.joinDate ? <Text style={ui.muted}>{defaultUserInfo.joinDate}</Text> : null}
          </View>
          <IconButton label="Modifier le profil" onPress={handleEditProfile}>
            <Pencil size={18} color={colors.text} />
          </IconButton>
        </View>

        <Animated.View entering={FadeInDown.delay(60).springify()}>
          <TouchableOpacity activeOpacity={0.85} onPress={() => setShowSubscriptionModal(true)} accessibilityRole="button">
            <HeroCard style={styles.plan}>
              <View style={styles.flex}>
                <Text style={ui.kicker}>FORMULE</Text>
                <Text style={styles.planTitle}>{plan?.display_name ?? 'Gratuit'}</Text>
                <Text style={ui.heroText} numberOfLines={2}>
                  {plan?.has_series_feedback
                    ? 'Conseil après chaque série · récap · programmes'
                    : plan?.has_session_recap
                      ? 'Récap de séance · programmes'
                      : 'Comptage et analyse du boîtier'}
                </Text>
              </View>
              {(plan?.max_ai_calls_per_month ?? 0) > 0 ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.planValue}>{remainingCalls}</Text>
                  <Text style={ui.heroText}>analyses restantes</Text>
                </View>
              ) : (
                <ChevronRight size={20} color="#fff" />
              )}
            </HeroCard>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).springify()} style={ui.tiles}>
          <Tile value={unlockedTrophies.length} label={unlockedTrophies.length > 1 ? 'trophées' : 'trophée'} />
          <Tile value={activity.reps.toLocaleString('fr-FR')} label="répétitions" />
          <Tile value={activity.workouts} label={activity.workouts > 1 ? 'séances' : 'séance'} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).springify()}>
          <Card onPress={() => router.push('/trophies')}>
            <View style={ui.rowBetween}>
              <Text style={ui.cardTitle}>Mes trophées</Text>
              <Text style={ui.link}>{unlockedTrophies.length}/{trophies.length} · Voir tout</Text>
            </View>
            {recentUnlocked.length ? (
              <View style={styles.badges}>
                {recentUnlocked.map((t) => (
                  <View key={t.id} style={styles.badgeItem}>
                    <View style={[styles.medal, { backgroundColor: TIER_COLORS[t.tier].bg, borderColor: TIER_COLORS[t.tier].edge }]}>
                      <TrophyBadge category={t.category} tier={t.tier} size={22} />
                    </View>
                    <Text style={styles.badgeName} numberOfLines={2}>{t.name}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={ui.muted}>Fais ta première séance pour débloquer « Premier pas ».</Text>
            )}
          </Card>
        </Animated.View>

        {userProfile ? (
          <Animated.View entering={FadeInDown.delay(170).springify()}>
            <Card>
              <Text style={ui.cardTitle}>Informations personnelles</Text>
              <View style={styles.infoGrid}>
                {[
                  ['Âge', userProfile.age ? `${userProfile.age} ans` : '–'],
                  ['Poids', userProfile.weight ? `${userProfile.weight} kg` : '–'],
                  ['Taille', userProfile.height ? `${userProfile.height} cm` : '–'],
                  ['Niveau', getLevelLabel(userProfile.level ?? '') || '–'],
                  ['Objectif', getGoalLabel(userProfile.goal ?? '') || '–'],
                ].map(([label, value]) => (
                  <View key={label} style={styles.infoItem}>
                    <Text style={ui.muted}>{label}</Text>
                    <Text style={styles.infoValue} numberOfLines={1}>{value}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <DeviceAndSessionCard />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(230).springify()}>
          <Card style={{ paddingVertical: 6 }}>
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={item.title}
                style={[styles.menuRow, index < menuItems.length - 1 && styles.menuDivider]}
                onPress={() => item.action?.()}
                accessibilityRole="button"
              >
                <View style={[styles.menuIcon, { backgroundColor: `${item.color}18` }]}>{renderIcon(item.icon, item.color)}</View>
                <Text style={styles.menuTitle}>{item.title}</Text>
                {item.badge ? <Text style={styles.menuBadge}>{item.badge}</Text> : <ChevronRight size={18} color={colors.textMuted} />}
              </TouchableOpacity>
            ))}
          </Card>
        </Animated.View>

        <Text style={styles.version}>MyRep · v1.0.0</Text>
      </Screen>

      {/* Modal d'abonnement IA */}
      <Modal
        visible={showSubscriptionModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowSubscriptionModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.subscriptionModalContainer}>
            <View style={styles.subscriptionModalHeader}>
              <Text style={styles.subscriptionModalTitle}>Abonnement IA</Text>
              <TouchableOpacity
                style={styles.subscriptionModalCloseButton}
                onPress={() => setShowSubscriptionModal(false)}
              >
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {currentSubscription && (
              <View style={styles.currentPlanBanner}>
                <Sparkles size={20} color="#FF9500" />
                <Text style={styles.currentPlanText}>
                  {currentSubscription.plan?.display_name}
                  {(currentSubscription.plan?.max_ai_calls_per_month ?? 0) > 0
                    ? ` — ${remainingCalls} utilisations de l'IA restantes ce mois`
                    : ' — sans coach IA'}
                </Text>
              </View>
            )}

            <ScrollView style={styles.plansContainer} showsVerticalScrollIndicator={false}>
              {availablePlans.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  style={[
                    styles.planCard,
                    currentSubscription?.plan?.name === plan.name && styles.planCardActive
                  ]}
                  onPress={() => handleSelectPlan(plan.name)}
                >
                  <View style={styles.planHeader}>
                    <Text style={styles.planName}>{plan.display_name}</Text>
                    {currentSubscription?.plan?.name === plan.name && (
                      <View style={styles.currentBadge}>
                        <Check size={16} color="#fff" />
                        <Text style={styles.currentBadgeText}>Actuel</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.planPrice}>
                    {Number(plan.price_monthly) === 0
                      ? 'Gratuit'
                      : `${Number(plan.price_monthly).toFixed(2).replace('.', ',')} €/mois`}
                  </Text>

                  <Text style={styles.planDescription}>{plan.description}</Text>

                  <View style={styles.planFeaturesContainer}>
                    {plan.features.map((feature: string, index: number) => (
                      <View key={index} style={styles.planFeatureItem}>
                        <Check size={16} color="#648564" />
                        <Text style={styles.planFeatureText}>{feature}</Text>
                      </View>
                    ))}
                  </View>

                  {plan.max_ai_calls_per_month > 0 && (
                    <View style={styles.planLimits}>
                      <Text style={styles.planLimitText}>
                        Jusqu'à {plan.max_ai_calls_per_month} utilisations de l'IA par mois
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </>
  );
}

const styles = StyleSheet.create({

  flex: { flex: 1, minWidth: 0 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },

  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },

  avatarText: { fontFamily: fonts.title, fontSize: 24, color: '#fff' },

  name: { fontFamily: fonts.title, fontSize: 26, color: colors.text },

  plan: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  planTitle: { fontFamily: fonts.title, fontSize: 24, color: '#fff', marginVertical: 2 },

  planValue: { fontFamily: fonts.bold, fontSize: 20, color: '#fff' },

  badges: { flexDirection: 'row' },

  badgeItem: { width: '25%', alignItems: 'center', gap: 6 },

  medal: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFF6D6', borderWidth: 3, borderColor: '#D4AF37', alignItems: 'center', justifyContent: 'center' },

  badgeName: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.text, textAlign: 'center' },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },

  infoItem: { width: '33.33%' },

  infoValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, marginTop: 2 },

  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },

  menuDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },

  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  menuTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.text },

  menuBadge: { fontFamily: fonts.bold, fontSize: 12, color: colors.primaryDark, backgroundColor: colors.primaryTint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },

  version: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, textAlign: 'center' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  subscriptionModalContainer: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },

  subscriptionModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },

  subscriptionModalTitle: {
    fontSize: 22,
    fontFamily: 'Ibrand',
    color: '#333',
  },

  subscriptionModalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },

  currentPlanBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E6',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },

  currentPlanText: {
    fontSize: 13,
    color: '#333',
    flex: 1,
  },

  plansContainer: {
    maxHeight: 500,
  },

  planCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },

  planCardActive: {
    borderColor: '#648564',
    backgroundColor: '#F0F4F0',
  },

  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  planName: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#333',
  },

  currentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#648564',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },

  currentBadgeText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },

  planPrice: {
    fontSize: 24,
    fontFamily: 'Ibrand',
    color: '#648564',
    marginBottom: 8,
  },

  planDescription: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
  },

  planFeaturesContainer: {
    marginBottom: 12,
  },

  planFeatureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },

  planFeatureText: {
    fontSize: 13,
    color: '#333',
    flex: 1,
  },

  planLimits: {
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    paddingTop: 12,
    marginTop: 8,
  },

  planLimitText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
});