import { supabase } from './SupabaseClient';
import { aiSubscriptionService } from './AISubscriptionService';

export interface UserProfile {
  age: number;
  height_cm: number;
  weight_kg: number;
  fitness_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  goal: string;
  training_frequency: number;
  injuries?: string;
  available_equipment?: string[];
}

export interface WorkoutSession {
  date: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: number;
    weight: number;
  }>;
  duration_minutes: number;
  total_volume: number;
}

export interface SeriesPerformance {
  exercise_name: string;
  weight_kg: number;
  reps: number;
  set_number: number;
  rep_speed_avg?: number;
  rep_speed_last?: number;
  rom_percent?: number;
  fatigue_index?: number;
  form_score?: number;
  bounce_flag?: boolean;
  sway_flag?: boolean;
  cheat_flag?: boolean;
  velocity?: number;
  power?: number;
  quality?: number;
}

export interface SeriesFeedback {
  correction: string | null;
  adjustment: string | null;
  instruction: string;
  next_weight_kg: number | null;
  next_reps: number | null;
  rest_seconds: number;
}

export interface BuildSessionConstraints {
  available_time_min: number;
  equipment: string[];
  priority?: string[];
  avoid?: string[];
}

export interface GeneratedExercise {
  name: string;
  sets: number;
  reps: number | string;
  weight_kg: number;
  rpe: number;
  tempo: string;
  rest_seconds: number;
  notes: string;
}

export interface GeneratedSession {
  session_name: string;
  estimated_duration_min: number;
  warmup: {
    duration_min: number;
    exercises: string[];
  };
  main_exercises: GeneratedExercise[];
  progression_plan: string;
  coaching_notes: string;
}

class OpenAICoachingService {
  private async getSupabaseUrl(): Promise<string> {
    return process.env.EXPO_PUBLIC_SUPABASE_URL || '';
  }

  private async getAuthToken(): Promise<string> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || '';
  }

  async getUserProfile(): Promise<UserProfile | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      let { data, error } = await supabase
        .from('user_profiles_extended')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error || !data) {
        console.log('📝 Création du profil par défaut...');
        const defaultProfile = {
          user_id: user.id,
          age: 30,
          height_cm: 175,
          weight_kg: 75,
          fitness_level: 'intermediate',
          goal: 'Force et hypertrophie',
          training_frequency: 3,
          available_equipment: ['Haltères', 'Barre', 'Banc'],
        };

        const { error: insertError } = await supabase
          .from('user_profiles_extended')
          .insert(defaultProfile);

        if (insertError) {
          console.error('Error creating default profile:', insertError);
        }

        data = defaultProfile;
      }

      return {
        age: data.age || 30,
        height_cm: data.height_cm || 175,
        weight_kg: data.weight_kg || 75,
        fitness_level: data.fitness_level || 'intermediate',
        goal: data.goal || 'Force et hypertrophie',
        training_frequency: data.training_frequency || 3,
        injuries: data.injuries || undefined,
        available_equipment: data.available_equipment || [],
      };
    } catch (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }
  }

  async getWorkoutHistory(limit: number = 8): Promise<WorkoutSession[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from('workout_history')
        .select('*')
        .eq('user_id', user.id)
        .order('workout_date', { ascending: false })
        .limit(limit);

      if (error || !data) return [];

      return data.map(session => ({
        date: new Date(session.workout_date).toISOString().split('T')[0],
        exercises: session.exercises as any[],
        duration_minutes: session.duration_minutes || 0,
        total_volume: Number(session.total_volume) || 0,
      }));
    } catch (error) {
      console.error('Error fetching workout history:', error);
      return [];
    }
  }

  async getSeriesFeedback(
    performance: SeriesPerformance
  ): Promise<SeriesFeedback> {
    try {
      const subscription = await aiSubscriptionService.getUserSubscription();
      console.log('🔍 Vérification abonnement pour feedback:', {
        hasSubscription: !!subscription,
        planName: subscription?.plan?.name,
        planDisplay: subscription?.plan?.display_name,
        hasFeedback: subscription?.plan?.has_series_feedback,
        remainingCalls: subscription?.plan?.max_ai_calls_per_month ?
          subscription.plan.max_ai_calls_per_month - subscription.ai_calls_this_month : 0
      });

      const accessCheck = await aiSubscriptionService.canUseAI('series_feedback');
      console.log('✅ Résultat vérification accès:', accessCheck);

      if (!accessCheck.allowed) {
        console.log('❌ Accès refusé:', accessCheck.reason);
        return {
          correction: null,
          adjustment: null,
          instruction: accessCheck.reason || 'Accès non autorisé',
          next_weight_kg: null,
          next_reps: null,
          rest_seconds: 90,
        };
      }

      console.log('✅ Accès autorisé - Appel OpenAI direct');

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const userProfile = await this.getUserProfile();
      if (!userProfile) {
        throw new Error('User profile not found');
      }

      const feedbackContext = `
Profil utilisateur:
- Âge: ${userProfile.age} ans
- Niveau: ${userProfile.fitness_level}
- Objectif: ${userProfile.goal}
${userProfile.injuries ? `- Contraintes: ${userProfile.injuries}` : ''}

Série terminée:
- Exercice: ${performance.exercise_name}
- Série ${performance.set_number}
- ${performance.reps} répétitions à ${performance.weight_kg}kg
${performance.velocity ? `- Vitesse moyenne: ${performance.velocity.toFixed(2)} m/s` : ''}
${performance.power ? `- Puissance: ${performance.power}W` : ''}
${performance.quality ? `- Qualité d'exécution: ${performance.quality}%` : ''}
${performance.fatigue_index ? `- Index de fatigue: ${performance.fatigue_index}%` : ''}
${performance.form_score ? `- Score de forme: ${performance.form_score}%` : ''}
${performance.bounce_flag ? '⚠️ Rebond détecté sur la barre' : ''}
${performance.sway_flag ? '⚠️ Balancement corporel détecté' : ''}
${performance.cheat_flag ? '⚠️ Compensation/triche détectée' : ''}

Donne-moi un feedback court sur cette série avec corrections techniques si nécessaire et ajustements pour la prochaine série.`;

      const openaiApiKey = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
      if (!openaiApiKey) {
        throw new Error('OpenAI API key not configured');
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: `Tu es un coach sportif expert. Tu dois TOUJOURS répondre EN FRANÇAIS avec un objet JSON valide contenant:
{
  "correction": "correction technique si nécessaire EN FRANÇAIS (ou null)",
  "adjustment": "ajustement suggéré pour la prochaine série EN FRANÇAIS (ou null)",
  "instruction": "instruction principale EN FRANÇAIS (texte court, max 50 caractères)",
  "next_weight_kg": poids suggéré pour la prochaine série (ou null),
  "next_reps": nombre de reps suggéré (ou null),
  "rest_seconds": temps de repos en secondes
}
IMPORTANT: Tous les textes doivent être EN FRANÇAIS. Ne réponds QUE avec le JSON, sans texte avant ou après.`
            },
            {
              role: 'user',
              content: feedbackContext,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.7,
          max_tokens: 400,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('OpenAI API error:', error);
        throw new Error('Failed to get AI feedback');
      }

      const openaiData = await response.json();
      const feedbackText = openaiData.choices[0]?.message?.content || '{}';

      let feedback: SeriesFeedback;
      try {
        feedback = JSON.parse(feedbackText);
      } catch {
        feedback = {
          correction: null,
          adjustment: null,
          instruction: feedbackText,
          next_weight_kg: null,
          next_reps: null,
          rest_seconds: 90,
        };
      }

      await supabase.from('ai_feedback_log').insert({
        user_id: user.id,
        feedback_type: 'series_feedback',
        request_payload: { performance, user: userProfile },
        response_payload: feedback,
        prompt_id: process.env.EXPO_PUBLIC_CHATGPT_PROMPT_ID,
        prompt_version: '2',
      });

      await supabase.from('series_performances').insert({
        user_id: user.id,
        exercise_name: performance.exercise_name,
        set_number: performance.set_number,
        reps: performance.reps,
        weight_kg: performance.weight_kg,
        rep_speed_avg: performance.rep_speed_avg,
        rep_speed_last: performance.rep_speed_last,
        rom_percent: performance.rom_percent,
        fatigue_index: performance.fatigue_index,
        form_score: performance.form_score,
        bounce_flag: performance.bounce_flag,
        sway_flag: performance.sway_flag,
        cheat_flag: performance.cheat_flag,
        velocity: performance.velocity,
        power: performance.power,
        quality: performance.quality,
      });

      await aiSubscriptionService.incrementAICallCounter();

      return feedback;
    } catch (error) {
      console.error('Error getting series feedback:', error);
      return {
        correction: null,
        adjustment: null,
        instruction: 'Continue comme ça !',
        next_weight_kg: null,
        next_reps: null,
        rest_seconds: 90,
      };
    }
  }

  async buildSession(
    constraints: BuildSessionConstraints
  ): Promise<GeneratedSession | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const userProfile = await this.getUserProfile();
      if (!userProfile) {
        throw new Error('User profile not found');
      }

      const history = await this.getWorkoutHistory(8);

      const historyContext = history.length > 0
        ? `\n\nHistorique récent (${history.length} séances):
${history.map((s, i) => `
Séance ${i + 1} (${s.date}):
- Durée: ${s.duration_minutes}min
- Volume: ${s.total_volume}kg
- Exercices: ${s.exercises.map(e => `${e.name} ${e.sets}x${e.reps} @ ${e.weight}kg`).join(', ')}
`).join('\n')}`
        : '';

      const userContext = `
Profil utilisateur:
- Âge: ${userProfile.age} ans
- Taille: ${userProfile.height_cm}cm
- Poids: ${userProfile.weight_kg}kg
- Niveau: ${userProfile.fitness_level}
- Objectif: ${userProfile.goal}
- Fréquence: ${userProfile.training_frequency}x/semaine
${userProfile.injuries ? `- Contraintes: ${userProfile.injuries}` : ''}
- Matériel disponible: ${constraints.equipment.join(', ') || 'Complet'}

⚠️ CONTRAINTES OBLIGATOIRES pour cette séance:
- DURÉE MAXIMALE ABSOLUE: ${constraints.available_time_min} minutes (échauffement + exercices + repos)
- La durée totale estimated_duration_min DOIT être EXACTEMENT ${constraints.available_time_min} minutes ou moins
${constraints.priority && constraints.priority.length > 0 ? `- GROUPES MUSCULAIRES À TRAVAILLER UNIQUEMENT: ${constraints.priority.join(', ')}` : '- Programme Full Body'}
${constraints.avoid && constraints.avoid.length > 0 ? `- NE PAS INCLURE: ${constraints.avoid.join(', ')}` : ''}
${historyContext}

IMPORTANT: Respecte STRICTEMENT la durée de ${constraints.available_time_min} minutes et travaille UNIQUEMENT les groupes musculaires demandés.`;

      console.log('🚀 Appel OpenAI direct pour génération de séance');
      console.log('📋 Contraintes envoyées:', {
        available_time_min: constraints.available_time_min,
        priority: constraints.priority,
        avoid: constraints.avoid,
        equipment: constraints.equipment
      });

      const openaiApiKey = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
      if (!openaiApiKey) {
        throw new Error('OpenAI API key not configured');
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: `Tu es un coach sportif expert francophone. Tu dois TOUJOURS répondre EN FRANÇAIS avec un objet JSON valide contenant:
{
  "session_name": "nom de la séance EN FRANÇAIS",
  "estimated_duration_min": durée en minutes (nombre),
  "warmup": {
    "duration_min": durée échauffement (nombre),
    "exercises": ["exercice1 EN FRANÇAIS", "exercice2 EN FRANÇAIS"]
  },
  "main_exercises": [
    {
      "name": "nom exercice EN FRANÇAIS",
      "sets": nombre de séries (nombre),
      "reps": "nombre de reps ou format (ex: 8-10)",
      "weight_kg": poids en kg (nombre),
      "rpe": 1-10 (nombre),
      "tempo": "format 3010",
      "rest_seconds": repos en secondes (nombre),
      "notes": "instructions EN FRANÇAIS"
    }
  ],
  "progression_plan": "plan de progression EN FRANÇAIS",
  "coaching_notes": "notes du coach EN FRANÇAIS"
}
🚨 RÈGLES CRITIQUES NON NÉGOCIABLES:
1. estimated_duration_min DOIT ÊTRE ÉGAL OU INFÉRIEUR au temps disponible demandé
2. Si on demande 45 minutes → estimated_duration_min = 45 maximum
3. Si on demande "haut du corps" → AUCUN exercice de jambes
4. Si on demande "jambes" → AUCUN exercice de haut du corps
5. Calcule: échauffement + (nombre exercices × temps par exercice × séries × (1 + repos)) ≤ temps demandé
6. Réduis le NOMBRE d'exercices si nécessaire pour respecter la durée
7. Tous les textes EN FRANÇAIS uniquement
8. Ne réponds QUE avec le JSON, sans texte avant ou après`
            },
            {
              role: 'user',
              content: userContext,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.8,
          max_tokens: 2500,
        }),
      });

      console.log('📡 Réponse OpenAI:', {
        status: response.status,
        ok: response.ok
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ OpenAI API error:', errorText);

        let errorDetails;
        try {
          const errorJson = JSON.parse(errorText);
          errorDetails = errorJson.error?.message || errorJson.message || errorText;
        } catch {
          errorDetails = errorText;
        }

        throw new Error(`OpenAI API error: ${errorDetails}`);
      }

      const openaiData = await response.json();
      console.log('📦 Réponse OpenAI complète:', JSON.stringify(openaiData, null, 2));

      const sessionText = openaiData.choices[0]?.message?.content || '{}';
      console.log('📝 Contenu de la réponse:', sessionText);

      let session: GeneratedSession;
      try {
        session = JSON.parse(sessionText);
        console.log('✅ Session parsée avec succès:', JSON.stringify(session, null, 2));
      } catch (parseError) {
        console.error('❌ Erreur de parsing:', parseError);
        console.error('❌ Texte brut reçu:', sessionText);
        throw new Error('Failed to parse AI response');
      }

      await supabase.from('ai_feedback_log').insert({
        user_id: user.id,
        feedback_type: 'build_session',
        request_payload: { constraints, user: userProfile, history },
        response_payload: session,
        prompt_id: process.env.EXPO_PUBLIC_CHATGPT_PROMPT_ID,
        prompt_version: '2',
      });

      console.log('✅ Séance générée avec succès');

      return session;
    } catch (error) {
      console.error('❌ Error building session:', error);
      throw error;
    }
  }

  async saveUserProfile(profile: Partial<UserProfile>): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { error } = await supabase
        .from('user_profiles_extended')
        .upsert({
          user_id: user.id,
          ...profile,
          updated_at: new Date().toISOString(),
        });

      return !error;
    } catch (error) {
      console.error('Error saving user profile:', error);
      return false;
    }
  }

  async saveWorkoutHistory(
    workoutName: string,
    exercises: any[],
    durationMinutes: number
  ): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const totalVolume = exercises.reduce(
        (sum, ex) => sum + (ex.sets * ex.reps * ex.weight),
        0
      );

      const { error } = await supabase
        .from('workout_history')
        .insert({
          user_id: user.id,
          workout_name: workoutName,
          workout_date: new Date().toISOString(),
          duration_minutes: durationMinutes,
          total_volume: totalVolume,
          exercises,
        });

      return !error;
    } catch (error) {
      console.error('Error saving workout history:', error);
      return false;
    }
  }
}

export const openAICoachingService = new OpenAICoachingService();
