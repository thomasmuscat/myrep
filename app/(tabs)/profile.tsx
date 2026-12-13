import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Switch, Alert, Modal, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, Settings, Bell, Shield, CircleHelp as HelpCircle, LogOut, ChevronRight, Moon, Mail, Lock, Award, Trophy, X, Sparkles, Check } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { getCurrentUser, signOut } from '../../components/SupabaseAuthService';
import { getProfile } from '../../components/SupabaseProfileService';
import { getUserTrophies, getUnlockedTrophies, getInProgressTrophies, Trophy as TrophyType, checkAndUpdateTrophies } from '../../components/TrophySystem';
import { TrophyCategory, TrophyTier } from '../../components/TrophyIcons';
import { aiSubscriptionService, AISubscriptionPlan, UserAISubscription } from '../../components/AISubscriptionService';
import { getWorkoutHistory } from '../../components/WorkoutStorage';
import { summarizeHistory } from '../../components/WorkoutMetrics';
import BluetoothManager from '../../components/BluetoothManager';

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
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [trophies, setTrophies] = useState<TrophyType[]>([]);
  const [unlockedTrophies, setUnlockedTrophies] = useState<TrophyType[]>([]);
  const [inProgressTrophies, setInProgressTrophies] = useState<TrophyType[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<TrophyCategory | null>(null);
  const [showTrophyModal, setShowTrophyModal] = useState(false);
  const [selectedTrophy, setSelectedTrophy] = useState<TrophyType | null>(null);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<AISubscriptionPlan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<UserAISubscription | null>(null);
  const [remainingCalls, setRemainingCalls] = useState<number>(0);
  const [activity, setActivity] = useState({ reps: 0, workouts: 0 });
  const connectedDevice = BluetoothManager.getInstance().getConnectedDevice();

  // Rechargé à chaque affichage : les modifications faites dans « Modifier le profil »
  // apparaissent désormais immédiatement au retour sur cet écran.
  useFocusEffect(
    useCallback(() => {
    const loadUserProfile = async () => {
      try {
        setLoading(true);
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
        setLoading(false);
      }
    };

    loadUserProfile();
    }, [])
  );
  
  // Charger les trophées de l'utilisateur
  const loadTrophies = useCallback(async () => {
    try {
      // Vérifier et mettre à jour les trophées
      await checkAndUpdateTrophies();
      
      // Récupérer tous les trophées
      const allTrophies = await getUserTrophies();
      setTrophies(allTrophies);
      
      // Récupérer les trophées débloqués
      const unlocked = await getUnlockedTrophies();
      setUnlockedTrophies(unlocked);
      
      // Récupérer les trophées en progression
      const inProgress = await getInProgressTrophies();
      setInProgressTrophies(inProgress);
    } catch (error) {
      console.error('Erreur lors du chargement des trophées:', error);
    }
  }, []);
  
  // Recharger les trophées à chaque fois que l'écran est affiché
  useFocusEffect(
    useCallback(() => {
      loadTrophies();
      loadSubscriptionData();
    }, [loadTrophies])
  );

  const loadSubscriptionData = async () => {
    try {
      console.log('🔄 Chargement des données d\'abonnement...');

      const plans = await aiSubscriptionService.getAvailablePlans();
      console.log('📋 Plans disponibles:', plans.length);
      setAvailablePlans(plans);

      const subscription = await aiSubscriptionService.getUserSubscription();
      console.log('💳 Abonnement actuel:', subscription?.plan?.display_name || 'Aucun');
      setCurrentSubscription(subscription);

      const remaining = await aiSubscriptionService.getRemainingCalls();
      console.log('🎯 Appels restants:', remaining);
      setRemainingCalls(remaining);
    } catch (error) {
      console.error('Error loading subscription data:', error);
    }
  };

  const handleSelectPlan = async (planName: string) => {
    const plan = availablePlans.find(p => p.name === planName);

    // Aucun paiement n'est encore intégré (ni App Store / Google Play, ni Stripe) :
    // l'ancien code activait Pro ou Premium gratuitement, sans transaction.
    if (plan && plan.price_monthly > 0) {
      Alert.alert(
        `${plan.display_name} — bientôt disponible`,
        'Le paiement des abonnements sera disponible prochainement. Vous conservez en attendant l\'accès gratuit.'
      );
      return;
    }

    Alert.alert(
      'Changer d\'abonnement',
      `Voulez-vous passer à l'abonnement ${planName} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            const success = await aiSubscriptionService.switchPlan(planName);
            if (success) {
              Alert.alert('Succès', 'Votre abonnement a été mis à jour !');
              await loadSubscriptionData();
              setShowSubscriptionModal(false);
            } else {
              Alert.alert('Erreur', 'Impossible de changer d\'abonnement');
            }
          }
        }
      ]
    );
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
  
  // Afficher les détails d'un trophée
  const showTrophyDetails = (trophy: TrophyType) => {
    setSelectedTrophy(trophy);
    setShowTrophyModal(true);
  };
  
  // Obtenir la couleur du niveau de trophée
  const getTrophyTierColor = (tier: TrophyTier): string => {
    switch (tier) {
      case TrophyTier.BRONZE: return '#CD7F32';
      case TrophyTier.SILVER: return '#C0C0C0';
      case TrophyTier.GOLD: return '#FFD700';
      case TrophyTier.PLATINUM: return '#E5E4E2';
      default: return '#CD7F32';
    }
  };
  
  // Filtrer les trophées par catégorie
  const getFilteredTrophies = (): TrophyType[] => {
    if (!selectedCategory) {
      return trophies;
    }
    return trophies.filter(trophy => trophy.category === selectedCategory);
  };
  
  // Obtenir toutes les catégories de trophées
  const getTrophyCategories = (): TrophyCategory[] => {
    const categories = new Set<TrophyCategory>();
    trophies.forEach(trophy => categories.add(trophy.category));
    return Array.from(categories);
  };
  
  const menuItems = [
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
    {
      title: 'Notifications',
      icon: 'Bell',
      color: '#FF9500',
      toggle: true,
      value: notifications,
      onToggle: (value: boolean) => {
        setNotifications(value);
        Alert.alert('Notifications', value ? 'Notifications activées' : 'Notifications désactivées');
      }
    },
    {
      title: 'Mode sombre',
      icon: 'Moon',
      color: '#5856D6',
      toggle: true,
      value: darkMode,
      onToggle: (value: boolean) => {
        setDarkMode(value);
        Alert.alert('Mode sombre', value ? 'Mode sombre activé (prochainement)' : 'Mode clair activé');
      }
    },
    {
      title: 'Confidentialité',
      icon: 'Shield',
      color: '#34C759',
      action: () => Alert.alert('Confidentialité', 'Paramètres de confidentialité à venir prochainement')
    },
    {
      title: 'Aide & Support',
      icon: 'HelpCircle',
      color: '#FF2D55',
      action: () => Alert.alert('Aide & Support', 'Besoin d\'aide ? Contactez-nous à support@myrep.com')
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profil</Text>
        <TouchableOpacity style={styles.settingsButton} onPress={handleEditProfile}>
          <Settings size={24} color="#333" />
        </TouchableOpacity>
      </View>
      
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <View style={styles.profileCard}>
            {/* Initiales à la place d'une photo de banque d'images présentée comme celle de l'utilisateur. */}
            <View style={[styles.avatar, { backgroundColor: '#648564', alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={{ color: '#fff', fontSize: 36, fontFamily: 'Ibrand' }}>{defaultUserInfo.initials}</Text>
            </View>
            <Text style={styles.userName}>{defaultUserInfo.name}</Text>
            <Text style={styles.userEmail}>{defaultUserInfo.email}</Text>
            <Text style={styles.joinDate}>{defaultUserInfo.joinDate}</Text>
            
            <TouchableOpacity style={styles.editProfileButton} onPress={handleEditProfile}>
              <Text style={styles.editProfileText}>Modifier le profil</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
        
        {userProfile && (
          <Animated.View entering={FadeInDown.delay(150).springify()}>
            <View style={styles.profileInfoCard}>
              <Text style={styles.profileInfoTitle}>Informations personnelles</Text>
              
              <View style={styles.profileInfoItem}>
                <Text style={styles.profileInfoLabel}>Âge</Text>
                <Text style={styles.profileInfoValue}>{userProfile.age} ans</Text>
              </View>
              
              <View style={styles.profileInfoItem}>
                <Text style={styles.profileInfoLabel}>Poids</Text>
                <Text style={styles.profileInfoValue}>{userProfile.weight} kg</Text>
              </View>
              
              <View style={styles.profileInfoItem}>
                <Text style={styles.profileInfoLabel}>Taille</Text>
                <Text style={styles.profileInfoValue}>{userProfile.height} cm</Text>
              </View>
              
              <View style={styles.profileInfoItem}>
                <Text style={styles.profileInfoLabel}>Niveau</Text>
                <Text style={styles.profileInfoValue}>{getLevelLabel(userProfile.level ?? '')}</Text>
              </View>
              
              <View style={styles.profileInfoItem}>
                <Text style={styles.profileInfoLabel}>Objectif</Text>
                <Text style={styles.profileInfoValue}>{getGoalLabel(userProfile.goal ?? '')}</Text>
              </View>
            </View>
          </Animated.View>
        )}
        
        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{unlockedTrophies.length}</Text>
              <Text style={styles.statLabel}>Trophées</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{activity.reps.toLocaleString('fr-FR')}</Text>
              <Text style={styles.statLabel}>Répétitions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{activity.workouts}</Text>
              <Text style={styles.statLabel}>Séances</Text>
            </View>
          </View>
        </Animated.View>
        
        {/* Section des trophées */}
        <Animated.View entering={FadeInDown.delay(250).springify()}>
          <View style={styles.trophiesSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Mes Trophées</Text>
              <Text style={styles.trophyCount}>{unlockedTrophies.length}/{trophies.length}</Text>
            </View>
            
            {/* Filtres par catégorie */}
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryFiltersContainer}
            >
              <TouchableOpacity 
                style={[
                  styles.categoryFilter,
                  !selectedCategory && styles.categoryFilterSelected
                ]}
                onPress={() => setSelectedCategory(null)}
              >
                <Text style={[
                  styles.categoryFilterText,
                  !selectedCategory && styles.categoryFilterTextSelected
                ]}>Tous</Text>
              </TouchableOpacity>
              
              {getTrophyCategories().map((category, index) => (
                <TouchableOpacity 
                  key={index}
                  style={[
                    styles.categoryFilter,
                    selectedCategory === category && styles.categoryFilterSelected
                  ]}
                  onPress={() => setSelectedCategory(category)}
                >
                  <Text style={[
                    styles.categoryFilterText,
                    selectedCategory === category && styles.categoryFilterTextSelected
                  ]}>{category}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            
            {/* Trophées débloqués */}
            <View style={styles.trophiesContainer}>
              {getFilteredTrophies().length > 0 ? (
                <FlatList
                  data={getFilteredTrophies()}
                  numColumns={3}
                  scrollEnabled={false}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity 
                      style={styles.trophyItem}
                      onPress={() => showTrophyDetails(item)}
                    >
                      <View style={[
                        styles.trophyIconContainer,
                        item.isUnlocked ? {
                          backgroundColor: `${getTrophyTierColor(item.tier)}20`,
                          borderColor: getTrophyTierColor(item.tier)
                        } : styles.trophyIconContainerLocked
                      ]}>
                        {item.isUnlocked ? (
                          <Image 
                            source={{ uri: item.imageUrl }} 
                            style={styles.trophyIcon}
                          />
                        ) : (
                          <Trophy size={24} color="#8E8E93" />
                        )}
                      </View>
                      <Text style={[
                        styles.trophyName,
                        !item.isUnlocked && styles.trophyNameLocked
                      ]} numberOfLines={1}>
                        {item.isUnlocked ? item.name : '???'}
                      </Text>
                      
                      {!item.isUnlocked && item.progress > 0 && (
                        <View style={styles.trophyProgressContainer}>
                          <View 
                            style={[
                              styles.trophyProgressBar,
                              { width: `${Math.min(100, (item.progress / item.condition.target) * 100)}%` }
                            ]} 
                          />
                          <Text style={styles.trophyProgressText}>
                            {item.progress}/{item.condition.target}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  )}
                />
              ) : (
                <View style={styles.emptyTrophiesContainer}>
                  <Trophy size={48} color="#8E8E93" />
                  <Text style={styles.emptyTrophiesText}>
                    Aucun trophée trouvé dans cette catégorie
                  </Text>
                </View>
              )}
            </View>
          </View>
        </Animated.View>
        
        <Animated.View entering={FadeInDown.delay(300).springify()}>
          <View style={styles.menuContainer}>
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.menuItem,
                  index === menuItems.length - 1 && styles.lastMenuItem
                ]}
                onPress={() => {
                  console.log('👆 Clic sur:', item.title);
                  if (item.action) {
                    console.log('👆 Action trouvée, exécution...');
                    item.action();
                  } else {
                    console.log('👆 Pas d\'action définie');
                  }
                }}
                disabled={!item.action && item.toggle}
              >
                <View style={[styles.menuIconContainer, { backgroundColor: `${item.color}15` }]}>
                  {renderIcon(item.icon, item.color)}
                </View>
                <Text style={styles.menuTitle}>{item.title}</Text>
                {item.badge && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge}</Text>
                  </View>
                )}
                {item.toggle ? (
                  <Switch
                    value={item.value}
                    onValueChange={item.onToggle}
                    trackColor={{ false: '#D1D1D6', true: item.color }}
                    thumbColor="#fff"
                  />
                ) : (
                  !item.badge && <ChevronRight size={20} color="#8E8E93" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>
        
        <Animated.View entering={FadeInDown.delay(400).springify()}>
          <View style={styles.deviceContainer}>
            <Text style={styles.deviceTitle}>Appareils connectés</Text>
            
            <View style={styles.deviceCard}>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>{connectedDevice?.name ?? 'Boîtier MyRep'}</Text>
                <Text style={styles.deviceStatus}>
                  {connectedDevice ? 'Connecté (simulation)' : 'Aucun boîtier connecté'}
                </Text>
              </View>
              <TouchableOpacity style={styles.deviceButton} onPress={() => router.push('/workout/connect-device')}>
                <Text style={styles.deviceButtonText}>Gérer</Text>
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity style={styles.addDeviceButton} onPress={() => router.push('/workout/connect-device')}>
              <Text style={styles.addDeviceText}>+ Ajouter un nouvel appareil</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
        
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>MyRep App v1.0.0</Text>
        </View>
        
        <View style={styles.bottomPadding} />
      </ScrollView>
      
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
                  {currentSubscription.plan?.display_name} - {remainingCalls} analyses restantes ce mois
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
                    {plan.price_monthly === 0 ? 'Gratuit' : `${plan.price_monthly}€/mois`}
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

                  <View style={styles.planLimits}>
                    <Text style={styles.planLimitText}>
                      {plan.max_ai_calls_per_month === 999999
                        ? 'Analyses IA illimitées'
                        : `${plan.max_ai_calls_per_month} analyses IA/mois`}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de détails du trophée */}
      <Modal
        visible={showTrophyModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowTrophyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.trophyModalContainer}>
            {selectedTrophy && (
              <>
                <View style={styles.trophyModalHeader}>
                  <Text style={styles.trophyModalTitle}>{selectedTrophy.name}</Text>
                  <TouchableOpacity 
                    style={styles.trophyModalCloseButton}
                    onPress={() => setShowTrophyModal(false)}
                  >
                    <X size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                
                <View style={[
                  styles.trophyModalIconContainer,
                  {
                    backgroundColor: `${getTrophyTierColor(selectedTrophy.tier)}20`,
                    borderColor: getTrophyTierColor(selectedTrophy.tier)
                  }
                ]}>
                  <Image 
                    source={{ uri: selectedTrophy.imageUrl }} 
                    style={styles.trophyModalIcon}
                  />
                </View>
                
                <Text style={styles.trophyModalCategory}>{selectedTrophy.category}</Text>
                <Text style={styles.trophyModalTier}>{selectedTrophy.tier}</Text>
                
                <Text style={styles.trophyModalDescription}>{selectedTrophy.description}</Text>
                
                {selectedTrophy.isUnlocked ? (
                  <View style={styles.trophyModalUnlockedContainer}>
                    <Award size={20} color="#34C759" />
                    <Text style={styles.trophyModalUnlockedText}>
                      Débloqué le {new Date(selectedTrophy.unlockedAt!).toLocaleDateString()}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.trophyModalProgressContainer}>
                    <Text style={styles.trophyModalProgressText}>
                      Progression: {selectedTrophy.progress}/{selectedTrophy.condition.target}
                    </Text>
                    <View style={styles.trophyModalProgressBarContainer}>
                      <View 
                        style={[
                          styles.trophyModalProgressBar,
                          { width: `${Math.min(100, (selectedTrophy.progress / selectedTrophy.condition.target) * 100)}%` }
                        ]} 
                      />
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Ibrand',
    color: '#333',
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
   },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 15,
  },
  userName: {
    fontSize: 20,
    fontFamily: 'Ibrand',
    color: '#333',
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  joinDate: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 15,
  },
  editProfileButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
  },
  editProfileText: {
    fontSize: 14,
    color: '#333',
  },
  profileInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  profileInfoTitle: {
    fontSize: 16,
    fontFamily: 'Ibrand',
    color: '#333',
    marginBottom: 15,
  },
  profileInfoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  profileInfoLabel: {
    fontSize: 14,
    color: '#666',
  },
  profileInfoValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: '80%',
    backgroundColor: '#f0f0f0',
  },
  statValue: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#333',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  // Styles pour la section des trophées
  trophiesSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Ibrand',
    color: '#333',
  },
  trophyCount: {
    fontSize: 14,
    color: '#648564',
  },
  categoryFiltersContainer: {
    paddingBottom: 15,
  },
  categoryFilter: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginRight: 10,
  },
  categoryFilterSelected: {
    backgroundColor: '#648564',
  },
  categoryFilterText: {
    fontSize: 14,
    color: '#333',
  },
  categoryFilterTextSelected: {
    color: '#fff',
  },
  trophiesContainer: {
    marginTop: 10,
  },
  trophyItem: {
    flex: 1,
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 5,
  },
  trophyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2,
  },
  trophyIconContainerLocked: {
    backgroundColor: '#f0f0f0',
    borderColor: '#8E8E93',
  },
  trophyIcon: {
    width: 40,
    height: 40,
  },
  trophyName: {
    fontSize: 12,
    fontWeight: '500',
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  trophyNameLocked: {
    color: '#8E8E93',
  },
  trophyProgressContainer: {
    width: '100%',
    height: 4,
    backgroundColor: '#f0f0f0',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 5,
  },
  trophyProgressBar: {
    height: '100%',
    backgroundColor: '#648564',
  },
  trophyProgressText: {
    fontSize: 10,
    color: '#8E8E93',
    marginTop: 5,
    textAlign: 'center',
  },
  emptyTrophiesContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  emptyTrophiesText: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 10,
    textAlign: 'center',
  },
  // Styles pour le modal de détails du trophée
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trophyModalContainer: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  trophyModalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  trophyModalTitle: {
    fontSize: 18,
    fontFamily: 'Ibrand',
    color: '#333',
    flex: 1,
  },
  trophyModalCloseButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trophyModalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
    borderWidth: 2,
  },
  trophyModalIcon: {
    width: 50,
    height: 50,
  },
  trophyModalCategory: {
    fontSize: 14,
    color: '#648564',
    marginBottom: 5,
  },
  trophyModalTier: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  trophyModalDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  trophyModalUnlockedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
  },
  trophyModalUnlockedText: {
    fontSize: 14,
    color: '#34C759',
    marginLeft: 10,
  },
  trophyModalProgressContainer: {
    width: '100%',
    alignItems: 'center',
  },
  trophyModalProgressText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  trophyModalProgressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  trophyModalProgressBar: {
    height: '100%',
    backgroundColor: '#648564',
  },
  menuContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  lastMenuItem: {
    borderBottomWidth: 0,
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  menuTitle: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  deviceContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  deviceTitle: {
    fontSize: 16,
    fontFamily: 'Ibrand',
    color: '#333',
    marginBottom: 15,
  },
  deviceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  deviceStatus: {
    fontSize: 12,
    color: '#34C759',
  },
  deviceButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: '#648564',
  },
  deviceButtonText: {
    fontSize: 12,
    color: '#fff',
  },
  addDeviceButton: {
    alignItems:  'center',
    paddingVertical: 12,
  },
  addDeviceText: {
    fontSize: 14,
    color: '#648564',
  },
  versionContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  versionText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  bottomPadding: {
    height: 80,
  },
  badge: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 'auto',
    marginRight: 8,
  },
  badgeText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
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