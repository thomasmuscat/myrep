import { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Image, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Send, Brain, Sparkles, Dumbbell, Clock, Calendar, Play } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { saveWorkout } from '../../components/WorkoutStorage';
import PerformanceAnalyticsService from '../../components/PerformanceAnalyticsService';
import { aiSubscriptionService } from '../../components/AISubscriptionService';
import { getCurrentUser } from '../../components/SupabaseAuthService';
import { createWorkout, addExerciseToWorkout } from '../../components/SupabaseWorkoutService';
import { supabase } from '../../components/SupabaseClient';
import { openAICoachingService } from '../../components/OpenAICoachingService';

// Types pour les messages du chat
type MessageType = 'user' | 'ai';

interface Message {
  id: string;
  type: MessageType;
  text: string;
  timestamp: Date;
  hasWorkout?: boolean;
}

// Type pour les suggestions rapides
interface QuickSuggestion {
  id: string;
  text: string;
}

// Type pour les séances recommandées
interface RecommendedWorkout {
  name: string;
  description: string;
  category: string;
  duration: number;
  exercises: Array<{
    name: string;
    sets: number;
    reps: number;
    weight: number;
    restTime: number;
    notes?: string;
  }>;
}

// Composant pour l'indicateur de frappe animé
const TypingIndicator = () => {
  const dot1Opacity = useSharedValue(0.5);
  const dot2Opacity = useSharedValue(0.5);
  const dot3Opacity = useSharedValue(0.5);
  
  const dot1Scale = useSharedValue(1);
  const dot2Scale = useSharedValue(1);
  const dot3Scale = useSharedValue(1);
  
  useEffect(() => {
    // Animation pour le premier point
    dot1Opacity.value = withRepeat(
      withTiming(1, { duration: 600, easing: Easing.ease }),
      -1,
      true
    );
    dot1Scale.value = withRepeat(
      withTiming(1.5, { duration: 600, easing: Easing.ease }),
      -1,
      true
    );
    
    // Animation pour le deuxième point avec délai
    setTimeout(() => {
      dot2Opacity.value = withRepeat(
        withTiming(1, { duration: 600, easing: Easing.ease }),
        -1,
        true
      );
      dot2Scale.value = withRepeat(
        withTiming(1.5, { duration: 600, easing: Easing.ease }),
        -1,
        true
      );
    }, 200);
    
    // Animation pour le troisième point avec délai
    setTimeout(() => {
      dot3Opacity.value = withRepeat(
        withTiming(1, { duration: 600, easing: Easing.ease }),
        -1,
        true
      );
      dot3Scale.value = withRepeat(
        withTiming(1.5, { duration: 600, easing: Easing.ease }),
        -1,
        true
      );
    }, 400);
  }, []);
  
  const dot1Style = useAnimatedStyle(() => {
    return {
      opacity: dot1Opacity.value,
      transform: [{ scale: dot1Scale.value }],
    };
  });
  
  const dot2Style = useAnimatedStyle(() => {
    return {
      opacity: dot2Opacity.value,
      transform: [{ scale: dot2Scale.value }],
    };
  });
  
  const dot3Style = useAnimatedStyle(() => {
    return {
      opacity: dot3Opacity.value,
      transform: [{ scale: dot3Scale.value }],
    };
  });
  
  return (
    <View style={styles.typingIndicator}>
      <Animated.View style={[styles.typingDot, dot1Style]} />
      <Animated.View style={[styles.typingDot, dot2Style]} />
      <Animated.View style={[styles.typingDot, dot3Style]} />
    </View>
  );
};

// Fonction pour extraire un workout du format Edge Function
const extractWorkoutFromEdgeFunction = (text: string): RecommendedWorkout | null => {
  try {
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
    if (!jsonMatch) return null;

    const sessionData = JSON.parse(jsonMatch[1]);

    return {
      name: sessionData.session_name || 'Séance personnalisée',
      description: sessionData.coaching_notes || '',
      category: 'Force',
      duration: sessionData.estimated_duration_min || 60,
      exercises: sessionData.main_exercises?.map((ex: any) => ({
        name: ex.name,
        sets: ex.sets,
        reps: typeof ex.reps === 'number' ? ex.reps : parseInt(ex.reps?.split('-')[0] || '10'),
        weight: ex.weight_kg || 0,
        restTime: ex.rest_seconds || 90,
        notes: ex.notes || '',
      })) || []
    };
  } catch (error) {
    console.error('Error extracting workout:', error);
    return null;
  }
};

// Composant pour afficher un message avec un programme d'entraînement
const WorkoutMessage = ({ message, onSave, onStart }: {
  message: Message,
  onSave: (workout: RecommendedWorkout) => void,
  onStart: (workout: RecommendedWorkout) => void
}) => {
  const [workout, setWorkout] = useState<RecommendedWorkout | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const extractWorkout = async () => {
      try {
        setLoading(true);
        const extractedWorkout = extractWorkoutFromEdgeFunction(message.text);
        if (extractedWorkout) {
          setWorkout(extractedWorkout);
        }
      } catch (error) {
        console.error('Error extracting workout:', error);
      } finally {
        setLoading(false);
      }
    };

    extractWorkout();
  }, [message.text]);
  
  // Formatter le texte du message pour supprimer le bloc JSON
  const formatMessageText = (text: string): string => {
    return text.replace(/```json\n[\s\S]*?\n```/g, '').trim();
  };
  
  if (loading) {
    return (
      <View style={styles.messageBubble}>
        <ActivityIndicator size="small" color="#648564" />
        <Text style={styles.aiMessageText}>Analyse du programme d'entraînement...</Text>
      </View>
    );
  }
  
  if (!workout) {
    return (
      <View style={styles.messageBubble}>
        <Text style={styles.aiMessageText}>{formatMessageText(message.text)}</Text>
      </View>
    );
  }
  
  return (
    <View style={styles.workoutMessageContainer}>
      <View style={styles.messageBubble}>
        <Text style={styles.aiMessageText}>{formatMessageText(message.text)}</Text>
      </View>
      
      <Animated.View 
        entering={FadeInUp.springify()}
        style={styles.workoutRecommendationContainer}
      >
        <View style={styles.workoutRecommendationHeader}>
          <Sparkles size={18} color="#FFD700" />
          <Text style={styles.workoutRecommendationTitle}>Programme Recommandé</Text>
        </View>
        
        <Text style={styles.workoutName}>{workout.name}</Text>
        <Text style={styles.workoutDescription}>{workout.description}</Text>
        
        <View style={styles.workoutMetaContainer}>
          <View style={styles.workoutMetaItem}>
            <Calendar size={14} color="#666" />
            <Text style={styles.workoutMetaText}>{workout.category}</Text>
          </View>
          <View style={styles.workoutMetaItem}>
            <Clock size={14} color="#666" />
            <Text style={styles.workoutMetaText}>{workout.duration} min</Text>
          </View>
          <View style={styles.workoutMetaItem}>
            <Dumbbell size={14} color="#666" />
            <Text style={styles.workoutMetaText}>{workout.exercises.length} exercices</Text>
          </View>
        </View>
        
        <View style={styles.exercisesList}>
          {workout.exercises.slice(0, 3).map((exercise, index) => (
            <View key={index} style={styles.exerciseItem}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <Text style={styles.exerciseDetails}>
                {exercise.sets} × {exercise.reps} • {exercise.weight > 0 ? `${exercise.weight} kg` : 'Poids du corps'}
              </Text>
            </View>
          ))}
          {workout.exercises.length > 3 && (
            <Text style={styles.moreExercisesText}>
              +{workout.exercises.length - 3} autres exercices
            </Text>
          )}
        </View>
        
        <View style={styles.workoutActionButtons}>
          <TouchableOpacity 
            style={styles.saveWorkoutButton}
            onPress={() => onSave(workout)}
          >
            <Text style={styles.saveWorkoutButtonText}>Enregistrer</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.startWorkoutButton}
            onPress={() => onStart(workout)}
          >
            <Play size={16} color="#fff" fill="#fff" />
            <Text style={styles.startWorkoutButtonText}>Démarrer</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};

export default function AiCoachScreen() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'ai',
      text: 'Bonjour ! Je suis votre coach IA. Je peux vous aider à créer un programme d\'entraînement personnalisé basé sur vos performances passées. Parlez-moi de vos objectifs, de votre niveau et de vos préférences.',
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<Array<{role: 'system' | 'user' | 'assistant', content: string}>>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [subscriptionPlan, setSubscriptionPlan] = useState<string>('free');
  const [hasAIAccess, setHasAIAccess] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const performanceService = useRef(PerformanceAnalyticsService.getInstance()).current;

  // Suggestions rapides pour aider l'utilisateur
  const quickSuggestions: QuickSuggestion[] = [
    { id: '1', text: 'Crée-moi un programme de musculation' },
    { id: '2', text: 'Je veux prendre du muscle' },
    { id: '3', text: 'Je suis débutant' },
    { id: '4', text: 'Je veux perdre du poids' },
    { id: '5', text: 'Je n\'ai que 30 minutes' },
    { id: '6', text: 'Je m\'entraîne à la maison' }
  ];

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const user = await getCurrentUser();
        if (user) {
          setUserId(user.id);

          const { data: profile } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          setUserProfile(profile);

          console.log('🔍 Chargement abonnement IA...');
          const subscription = await aiSubscriptionService.getUserSubscription();

          if (subscription && subscription.plan) {
            console.log('✅ Plan détecté:', subscription.plan.name);
            setSubscriptionPlan(subscription.plan.name);

            const canUse = await aiSubscriptionService.canUseAI('session_generation');
            console.log('🤖 Accès IA:', canUse);
            setHasAIAccess(canUse.allowed);

            if (!canUse.allowed) {
              const upgradeMessage: Message = {
                id: Date.now().toString(),
                type: 'ai',
                text: `⚠️ ${canUse.reason}. Vous utilisez actuellement le plan ${subscription.plan.display_name}. Pour créer des programmes personnalisés avec l'IA, passez à un plan supérieur.`,
                timestamp: new Date()
              };
              setMessages(prev => [...prev, upgradeMessage]);
            } else {
              console.log(`🎉 Accès IA autorisé - Appels restants: ${canUse.remainingCalls}`);
            }
          } else {
            console.log('⚠️ Aucun abonnement trouvé');
            setHasAIAccess(false);
          }
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };

    loadUserData();
  }, []);

  useEffect(() => {
    if (scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages, isTyping]);

  // Vérifier si un message contient un programme d'entraînement
  const checkForWorkoutInMessage = (text: string): boolean => {
    return text.includes('```json') && 
           (text.includes('"exercises"') || text.includes('"name"') || text.includes('"duration"'));
  };

  const parseUserRequest = (text: string): { duration: number, priority: string[], avoid: string[] } => {
    const lowerText = text.toLowerCase();

    // Extraction de la durée
    let duration = 60; // défaut
    const durationMatch = lowerText.match(/(\d+)\s*(min|minute|minutes)/);
    if (durationMatch) {
      duration = parseInt(durationMatch[1]);
    }

    // Extraction des groupes musculaires prioritaires
    const priority: string[] = [];
    if (lowerText.includes('haut du corps') || lowerText.includes('haut') || lowerText.includes('upper body')) {
      priority.push('Pectoraux', 'Dos', 'Épaules', 'Bras');
    }
    if (lowerText.includes('bas du corps') || lowerText.includes('jambes') || lowerText.includes('lower body')) {
      priority.push('Quadriceps', 'Ischio-jambiers', 'Fessiers', 'Mollets');
    }
    if (lowerText.includes('pectoraux') || lowerText.includes('pecs') || lowerText.includes('chest')) {
      priority.push('Pectoraux');
    }
    if (lowerText.includes('dos') || lowerText.includes('back')) {
      priority.push('Dos');
    }
    if (lowerText.includes('épaules') || lowerText.includes('shoulders')) {
      priority.push('Épaules');
    }
    if (lowerText.includes('bras') || lowerText.includes('biceps') || lowerText.includes('triceps')) {
      priority.push('Bras');
    }
    if (lowerText.includes('jambes') || lowerText.includes('legs') || lowerText.includes('quadriceps')) {
      priority.push('Quadriceps', 'Ischio-jambiers');
    }
    if (lowerText.includes('abdos') || lowerText.includes('core') || lowerText.includes('abs')) {
      priority.push('Abdominaux');
    }

    // Extraction des zones à éviter
    const avoid: string[] = [];
    if (lowerText.includes('sans jambes') || lowerText.includes('pas de jambes')) {
      avoid.push('Jambes');
    }
    if (lowerText.includes('sans dos') || lowerText.includes('pas de dos')) {
      avoid.push('Dos');
    }

    return { duration, priority, avoid };
  };

  const sendMessage = useCallback(async (text: string = inputText) => {
    if (!text.trim() || !userId) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      text: text.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsTyping(true);

    try {
      console.log('🚀 Envoi message, appel OpenAI direct via service...');

      // Parser la demande utilisateur
      const parsedRequest = parseUserRequest(text);
      console.log('📝 Paramètres extraits:', parsedRequest);

      const sessionData = await openAICoachingService.buildSession({
        available_time_min: parsedRequest.duration,
        equipment: userProfile?.available_equipment || [],
        priority: parsedRequest.priority,
        avoid: parsedRequest.avoid
      });

      if (!sessionData) {
        throw new Error('Impossible de générer la séance');
      }

      console.log('✅ Séance générée:', JSON.stringify(sessionData, null, 2));

      const aiMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        text: `\`\`\`json\n${JSON.stringify(sessionData, null, 2)}\n\`\`\`\n\nVoici votre programme d'entraînement personnalisé ! Il est adapté à votre profil et vos objectifs.`,
        timestamp: new Date(),
        hasWorkout: true
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error: any) {
      console.error('Erreur lors de la génération de la réponse:', error);

      const errorMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        text: error.message || "Désolé, j'ai rencontré un problème. Pouvez-vous reformuler votre question ?",
        timestamp: new Date()
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  }, [inputText, userId, userProfile, performanceService]);

  const saveRecommendedWorkout = async (workout: RecommendedWorkout) => {
    if (!userId) return;

    try {
      const savedWorkout = await createWorkout(userId, {
        name: workout.name,
        description: workout.description,
        duration_minutes: workout.duration,
        category: workout.category,
        difficulty: 'intermediate',
      });

      for (let i = 0; i < workout.exercises.length; i++) {
        const ex = workout.exercises[i];
        await addExerciseToWorkout(savedWorkout.id, {
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          rest_seconds: ex.restTime,
          notes: ex.notes || '',
          order_index: i,
        });
      }

      const aiMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        text: 'Parfait ! J\'ai enregistré cette séance dans vos programmes. Vous pouvez la retrouver dans la section "Mes séances".',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);

      Alert.alert(
        'Séance enregistrée',
        `La séance "${workout.name}" a été enregistrée avec succès dans Supabase.`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement de la séance:', error);

      const aiMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        text: 'Désolé, une erreur est survenue lors de l\'enregistrement de la séance. Veuillez réessayer.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);
    }
  };

  const startRecommendedWorkout = async (workout: RecommendedWorkout) => {
    if (!userId) return;

    try {
      const savedWorkout = await createWorkout(userId, {
        name: workout.name,
        description: workout.description,
        duration_minutes: workout.duration,
        category: workout.category,
        difficulty: 'intermediate',
      });

      for (let i = 0; i < workout.exercises.length; i++) {
        const ex = workout.exercises[i];
        await addExerciseToWorkout(savedWorkout.id, {
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          rest_seconds: ex.restTime,
          notes: ex.notes || '',
          order_index: i,
        });
      }

      router.push(`/workout/${savedWorkout.id}`);
    } catch (error) {
      console.error('Erreur lors du démarrage de la séance:', error);

      const aiMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        text: 'Désolé, une erreur est survenue lors du démarrage de la séance. Veuillez réessayer.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiMessage]);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Coach IA</Text>
          <View style={styles.aiStatusContainer}>
            <View style={styles.aiStatusDot} />
            <Text style={styles.aiStatusText}>En ligne</Text>
          </View>
        </View>
        <View style={styles.aiIconContainer}>
          <Sparkles size={24} color="#648564" />
        </View>
      </View>
      
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
        keyboardVerticalOffset={100}
      >
        <ScrollView 
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((message, index) => (
            <Animated.View 
              key={message.id}
              entering={FadeInDown.delay(index * 100).springify()}
              style={[
                styles.messageContainer,
                message.type === 'user' ? styles.userMessageContainer : styles.aiMessageContainer
              ]}
            >
              {message.type === 'ai' && (
                <View style={styles.aiAvatarContainer}>
                  <Sparkles size={18} color="#648564" />
                </View>
              )}
              
              {message.type === 'ai' && message.hasWorkout ? (
                <WorkoutMessage 
                  message={message} 
                  onSave={saveRecommendedWorkout}
                  onStart={startRecommendedWorkout}
                />
              ) : (
                <View 
                  style={[
                    styles.messageBubble,
                    message.type === 'user' ? styles.userMessageBubble : styles.aiMessageBubble
                  ]}
                >
                  <Text 
                    style={[
                      styles.messageText,
                      message.type === 'user' ? styles.userMessageText : styles.aiMessageText
                    ]}
                  >
                    {message.text}
                  </Text>
                </View>
              )}
            </Animated.View>
          ))}
          
          {isTyping && (
            <Animated.View
              entering={FadeInUp.springify()}
              style={[styles.messageContainer, styles.aiMessageContainer]}
            >
              <View style={styles.aiAvatarContainer}>
                <Sparkles size={18} color="#648564" />
              </View>
              <View style={[styles.messageBubble, styles.aiMessageBubble, styles.typingBubble]}>
                <TypingIndicator />
              </View>
            </Animated.View>
          )}
        </ScrollView>
        
        <View style={styles.quickSuggestionsContainer}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickSuggestionsContent}
          >
            {quickSuggestions.map(suggestion => (
              <TouchableOpacity 
                key={suggestion.id}
                style={styles.suggestionButton}
                onPress={() => sendMessage(suggestion.text)}
              >
                <Text style={styles.suggestionText}>{suggestion.text}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Posez une question à votre coach IA..."
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity 
            style={[
              styles.sendButton,
              !inputText.trim() && styles.sendButtonDisabled
            ]}
            onPress={() => sendMessage()}
            disabled={!inputText.trim()}
          >
            <Send size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  aiStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  aiStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34C759',
    marginRight: 5,
  },
  aiStatusText: {
    fontSize: 12,
    color: '#666',
  },
  aiIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 15,
  },
  messagesContent: {
    paddingTop: 15,
    paddingBottom: 10,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    maxWidth: '85%',
  },
  userMessageContainer: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  aiMessageContainer: {
    alignSelf: 'flex-start',
  },
  aiAvatarContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(100, 133, 100, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxWidth: '90%',
  },
  userMessageBubble: {
    backgroundColor: '#648564',
    borderBottomRightRadius: 4,
  },
  aiMessageBubble: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#fff',
  },
  aiMessageText: {
    color: '#333',
  },
  typingBubble: {
    paddingVertical: 15,
    paddingHorizontal: 15,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 20,
    width: 40,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#666',
    marginHorizontal: 2,
    opacity: 0.5,
  },
  quickSuggestionsContainer: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  quickSuggestionsContent: {
    paddingHorizontal: 15,
  },
  suggestionButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
  },
  suggestionText: {
    fontSize: 14,
    color: '#333',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  input: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 16,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  workoutMessageContainer: {
    flexDirection: 'column',
    maxWidth: '100%',
  },
  workoutRecommendationContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    alignSelf: 'center',
    width: '95%',
  },
  workoutRecommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  workoutRecommendationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#648564',
    marginLeft: 5,
  },
  workoutName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  workoutDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  workoutMetaContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  workoutMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  workoutMetaText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 5,
  },
  exercisesList: {
    marginBottom: 15,
  },
  exerciseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  exerciseDetails: {
    fontSize: 14,
    color: '#666',
  },
  moreExercisesText: {
    fontSize: 14,
    color: '#648564',
    marginTop: 8,
    textAlign: 'center',
  },
  workoutActionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  saveWorkoutButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 10,
  },
  saveWorkoutButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  startWorkoutButton: {
    flex: 1,
    backgroundColor: '#648564',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  startWorkoutButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#fff',
    marginLeft: 8,
  }
});