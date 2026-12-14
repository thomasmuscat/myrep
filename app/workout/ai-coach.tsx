import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Send, Sparkles, Dumbbell, Clock, Calendar, Play } from 'lucide-react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { saveProgram } from '../../components/WorkoutStorage';
import { aiSubscriptionService } from '../../components/AISubscriptionService';
import { coachService, type CoachMessage } from '../../components/CoachService';
import { describeProgram, type CoachProgram } from '../../components/programPlan';

/**
 * Coach IA : une vraie conversation avec Claude, spécialiste musculation.
 * Quand l'utilisateur demande une séance ou un programme, le coach le crée et l'application
 * l'enregistre directement dans « Mes séances » (une séance par semaine × jour).
 */

interface Message {
  id: string;
  type: 'user' | 'ai';
  text: string;
  program?: CoachProgram;
  /** Message local (accueil, erreur) : n'est pas renvoyé au coach. */
  local?: boolean;
}

const QUICK_SUGGESTIONS = [
  'Crée-moi un programme de 4 semaines, 3 séances par semaine',
  'Une séance haut du corps de 45 minutes',
  'Je débute, par quoi commencer ?',
  'Programme force sur 6 semaines',
  'Je m\'entraîne à la maison sans matériel',
  'Comment progresser au développé couché ?',
];

let messageCounter = 0;
const newId = () => `${Date.now()}-${++messageCounter}`;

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
  // Intentionnel : valeurs animées stables / exécution au montage ou à chaque changement listé.
  // eslint-disable-next-line react-hooks/exhaustive-deps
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


/** Aperçu d'un programme créé par le coach, avec enregistrement en un geste. */
const ProgramCard = ({ program, onSave, onStart, saving }: {
  program: CoachProgram;
  onSave: (program: CoachProgram) => void;
  onStart: (program: CoachProgram) => void;
  saving: boolean;
}) => {
  const [sessionIndex, setSessionIndex] = useState(0);
  const session = program.sessions[sessionIndex] ?? program.sessions[0];
  const totalSessions = program.weeks * program.sessions.length;

  return (
    <Animated.View entering={FadeInUp.springify()} style={styles.workoutRecommendationContainer}>
      <View style={styles.workoutRecommendationHeader}>
        <Sparkles size={18} color="#FFD700" />
        <Text style={styles.workoutRecommendationTitle}>
          {program.weeks > 1 ? 'Programme du coach' : 'Séance du coach'}
        </Text>
      </View>

      <Text style={styles.workoutName}>{program.name}</Text>
      {!!program.description && <Text style={styles.workoutDescription}>{program.description}</Text>}

      <View style={styles.workoutMetaContainer}>
        <View style={styles.workoutMetaItem}>
          <Calendar size={14} color="#666" />
          <Text style={styles.workoutMetaText}>
            {totalSessions > 1 ? `${program.weeks} sem. · ${totalSessions} séances` : '1 séance'}
          </Text>
        </View>
        <View style={styles.workoutMetaItem}>
          <Clock size={14} color="#666" />
          <Text style={styles.workoutMetaText}>{session.estimated_duration_min} min</Text>
        </View>
        <View style={styles.workoutMetaItem}>
          <Dumbbell size={14} color="#666" />
          <Text style={styles.workoutMetaText}>{session.exercises.length} exercices</Text>
        </View>
      </View>

      {program.sessions.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sessionTabs}>
          {program.sessions.map((s, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.sessionTab, i === sessionIndex && styles.sessionTabActive]}
              onPress={() => setSessionIndex(i)}
            >
              <Text style={[styles.sessionTabText, i === sessionIndex && styles.sessionTabTextActive]}>{s.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <View style={styles.exercisesList}>
        {session.exercises.map((exercise, index) => (
          <View key={index} style={styles.exerciseItem}>
            <Text style={[styles.exerciseName, styles.exerciseNameFlex]} numberOfLines={2}>{exercise.name}</Text>
            <Text style={styles.exerciseDetails}>
              {exercise.sets} × {exercise.rep_range || exercise.reps} · {exercise.weight_kg > 0 ? `${exercise.weight_kg} kg` : 'PdC'}
            </Text>
          </View>
        ))}
      </View>

      {program.weeks > 1 && (
        <View style={styles.progressionBox}>
          {program.progression.map(week => (
            <Text key={week.week} style={styles.progressionText}>
              S{week.week}{week.deload ? ' (décharge)' : ''} : {week.load_change_percent === 0
                ? 'charges de base'
                : `${week.load_change_percent > 0 ? '+' : ''}${String(week.load_change_percent).replace('.', ',')} % de charge`}
              {week.focus ? ` — ${week.focus}` : ''}
            </Text>
          ))}
        </View>
      )}

      <View style={styles.workoutActionButtons}>
        <TouchableOpacity style={styles.saveWorkoutButton} onPress={() => onSave(program)} disabled={saving}>
          <Text style={styles.saveWorkoutButtonText}>
            Enregistrer
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.startWorkoutButton} onPress={() => onStart(program)} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Play size={16} color="#fff" fill="#fff" />}
          <Text style={styles.startWorkoutButtonText}>Démarrer</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export default function AiCoachScreen() {
  const [messages, setMessages] = useState<Message[]>([{
    id: 'welcome',
    type: 'ai',
    local: true,
    text: 'Salut ! Je suis ton coach MyRep. Dis-moi ton objectif, ton niveau, combien de fois tu peux t\'entraîner par semaine et ton matériel : je te crée une séance ou un programme complet, directement utilisable dans l\'application.',
  }]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  /** null tant que l'abonnement n'est pas chargé. */
  const [hasAIAccess, setHasAIAccess] = useState<boolean | null>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    aiSubscriptionService.canUseAI('session_generation')
      .then(access => {
        setHasAIAccess(access.allowed);
        if (!access.allowed) {
          setMessages(prev => [...prev, {
            id: newId(),
            type: 'ai',
            local: true,
            text: `${access.reason ?? 'Le coach IA n\'est pas disponible'}. Le coach IA et les programmes sont inclus dans les formules Coach et Premium (Profil > Abonnement).`,
          }]);
        }
      })
      .catch(() => setHasAIAccess(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    return () => clearTimeout(timer);
  }, [messages, isTyping]);

  const sendMessage = useCallback(async (text: string = inputText) => {
    const content = text.trim();
    if (!content || isTyping) return;
    if (hasAIAccess === false) {
      setMessages(prev => [...prev, {
        id: newId(), type: 'ai', local: true,
        text: 'Le coach IA est inclus dans les formules Coach et Premium.',
      }]);
      return;
    }

    const userMessage: Message = { id: newId(), type: 'user', text: content };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setInputText('');
    setIsTyping(true);

    try {
      // Le coach reçoit toute la conversation (hors messages locaux) ; un programme déjà
      // proposé lui est rappelé en une ligne pour qu'il puisse l'ajuster.
      const history: CoachMessage[] = conversation
        .filter(m => !m.local)
        .map(m => ({
          role: m.type === 'user' ? 'user' : 'assistant',
          content: m.program
            ? `${m.text}\n[Programme proposé : ${describeProgram(m.program)}]`
            : m.text,
        }));
      const answer = await coachService.chat(history);
      setMessages(prev => [...prev, {
        id: newId(),
        type: 'ai',
        text: answer.reply || (answer.program ? 'Voici ce que je te propose :' : '…'),
        program: answer.program ?? undefined,
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: newId(), type: 'ai', local: true,
        text: error instanceof Error ? error.message : 'Le coach IA est indisponible pour le moment.',
      }]);
    } finally {
      setIsTyping(false);
    }
  }, [inputText, isTyping, hasAIAccess, messages]);

  const storeProgram = async (messageId: string, program: CoachProgram, start: boolean) => {
    setSavingId(messageId);
    try {
      const first = await saveProgram(program);
      if (start) {
        router.push(`/workout/${first.id}`);
        return;
      }
      const count = program.weeks * program.sessions.length;
      setMessages(prev => [...prev, {
        id: newId(), type: 'ai', local: true,
        text: count > 1
          ? `C'est enregistré : ${count} séances t'attendent dans « Mes séances ». Lance-les dans l'ordre, je m'occupe de la progression.`
          : 'C\'est enregistré dans « Mes séances ».',
      }]);
    } catch (error) {
      console.error('Enregistrement du programme', error);
      Alert.alert('Enregistrement impossible', 'Vérifie ta connexion et réessaie.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Coach IA</Text>
          <View style={styles.aiStatusContainer}>
            <View style={[styles.aiStatusDot, hasAIAccess === false && styles.aiStatusDotOff]} />
            <Text style={styles.aiStatusText}>{hasAIAccess === false ? 'Formule Coach requise' : 'Spécialiste musculation'}</Text>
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
          {messages.map(message => (
            <Animated.View key={message.id} entering={FadeInDown.springify()}>
              <View
                style={[
                  styles.messageContainer,
                  message.type === 'user' ? styles.userMessageContainer : styles.aiMessageContainer,
                ]}
              >
                {message.type === 'ai' && (
                  <View style={styles.aiAvatarContainer}>
                    <Sparkles size={18} color="#648564" />
                  </View>
                )}
                <View style={[styles.messageBubble, message.type === 'user' ? styles.userMessageBubble : styles.aiMessageBubble]}>
                  <Text style={[styles.messageText, message.type === 'user' ? styles.userMessageText : styles.aiMessageText]}>
                    {message.text}
                  </Text>
                </View>
              </View>
              {message.program && (
                <ProgramCard
                  program={message.program}
                  saving={savingId === message.id}
                  onSave={program => storeProgram(message.id, program, false)}
                  onStart={program => storeProgram(message.id, program, true)}
                />
              )}
            </Animated.View>
          ))}

          {isTyping && (
            <Animated.View entering={FadeInUp.springify()} style={[styles.messageContainer, styles.aiMessageContainer]}>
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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickSuggestionsContent}>
            {QUICK_SUGGESTIONS.map(suggestion => (
              <TouchableOpacity key={suggestion} style={styles.suggestionButton} onPress={() => sendMessage(suggestion)}>
                <Text style={styles.suggestionText}>{suggestion}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Écris à ton coach…"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[styles.sendButton, (!inputText.trim() || isTyping) && styles.sendButtonDisabled]}
            onPress={() => sendMessage()}
            disabled={!inputText.trim() || isTyping}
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
    fontFamily: 'Ibrand',
    fontSize: 18,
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
  aiStatusDotOff: {
    backgroundColor: '#FF9500',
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
    fontFamily: 'Ibrand',
    fontSize: 14,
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
  exerciseNameFlex: {
    flex: 1,
    marginRight: 8,
  },
  sessionTabs: {
    marginBottom: 10,
  },
  sessionTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#f0f0f0',
    marginRight: 8,
  },
  sessionTabActive: {
    backgroundColor: '#648564',
  },
  sessionTabText: {
    fontSize: 13,
    color: '#333',
  },
  sessionTabTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  progressionBox: {
    backgroundColor: 'rgba(100, 133, 100, 0.08)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 15,
  },
  progressionText: {
    fontSize: 13,
    color: '#444',
    lineHeight: 19,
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