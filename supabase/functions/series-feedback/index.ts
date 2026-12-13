import { createClient } from "npm:@supabase/supabase-js@2.95.3";

/** Affiche « non renseigné » plutôt que « null ans » / « undefinedkg » dans le prompt. */
const fmt = (value: unknown, suffix = ""): string =>
  value === null || value === undefined || value === "" ? "non renseigné" : `${value}${suffix}`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SeriesFeedbackRequest {
  type: "SERIES_FEEDBACK";
  user: {
    age: number;
    height_cm: number;
    weight_kg: number;
    fitness_level: string;
    goal: string;
    training_frequency: number;
    injuries?: string;
    available_equipment?: string[];
  };
  history?: {
    last_sessions: Array<{
      date: string;
      exercises: any[];
      duration_minutes: number;
      total_volume: number;
    }>;
  };
  live: {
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
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiApiKey) {
      return new Response(
        JSON.stringify({ error: "OpenAI API key not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
      },
    });

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Vérifier l'abonnement IA de l'utilisateur
    const { data: subscription, error: subError } = await supabase
      .from("user_ai_subscriptions")
      .select(`
        *,
        plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (*)
      `)
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    console.log("🔍 Vérification abonnement:", {
      userId: user.id,
      hasSubscription: !!subscription,
      plan: subscription?.plan?.name,
      hasFeedback: subscription?.plan?.has_series_feedback,
      calls: subscription?.ai_calls_this_month,
      maxCalls: subscription?.plan?.max_ai_calls_per_month,
    });

    if (!subscription || !subscription.plan) {
      return new Response(
        JSON.stringify({
          error: "No active subscription",
          correction: null,
          adjustment: null,
          instruction: "Vous devez avoir un abonnement actif pour utiliser le coaching IA.",
          next_weight_kg: null,
          next_reps: null,
          rest_seconds: 90,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Vérifier que le plan permet le feedback de série
    if (!subscription.plan.has_series_feedback) {
      return new Response(
        JSON.stringify({
          error: "Feature not available in your plan",
          correction: null,
          adjustment: null,
          instruction: "Votre abonnement ne permet pas l'analyse de séries. Passez à un abonnement supérieur.",
          next_weight_kg: null,
          next_reps: null,
          rest_seconds: 90,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Vérifier le nombre d'appels restants
    if (subscription.ai_calls_this_month >= subscription.plan.max_ai_calls_per_month) {
      return new Response(
        JSON.stringify({
          error: "Monthly limit reached",
          correction: null,
          adjustment: null,
          instruction: `Limite mensuelle atteinte (${subscription.plan.max_ai_calls_per_month} analyses). Passez à un abonnement supérieur pour continuer.`,
          next_weight_kg: null,
          next_reps: null,
          rest_seconds: 90,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("✅ Abonnement valide - Appel OpenAI autorisé");

    const requestData: SeriesFeedbackRequest = await req.json();

    // Préparer le contexte pour le feedback de série
    const feedbackContext = `
Profil utilisateur:
- Âge: ${fmt(requestData.user.age, " ans")}
- Niveau: ${fmt(requestData.user.fitness_level)}
- Objectif: ${fmt(requestData.user.goal)}
${requestData.user.injuries ? `- Contraintes: ${requestData.user.injuries}` : ""}

Série terminée:
- Exercice: ${requestData.live.exercise_name}
- Série ${requestData.live.set_number}
- ${requestData.live.reps} répétitions à ${requestData.live.weight_kg}kg
${requestData.live.velocity ? `- Vitesse moyenne: ${requestData.live.velocity.toFixed(2)} m/s` : ""}
${requestData.live.power ? `- Puissance: ${requestData.live.power}W` : ""}
${requestData.live.quality ? `- Qualité d'exécution: ${requestData.live.quality}%` : ""}
${requestData.live.fatigue_index ? `- Index de fatigue: ${requestData.live.fatigue_index}%` : ""}
${requestData.live.form_score ? `- Score de forme: ${requestData.live.form_score}%` : ""}
${requestData.live.bounce_flag ? "⚠️ Rebond détecté sur la barre" : ""}
${requestData.live.sway_flag ? "⚠️ Balancement corporel détecté" : ""}
${requestData.live.cheat_flag ? "⚠️ Compensation/triche détectée" : ""}

Donne-moi un feedback court sur cette série avec corrections techniques si nécessaire et ajustements pour la prochaine série.`;

    const openaiResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiApiKey}`,
          "OpenAI-Beta": "prompt-sdk-v1"
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `Tu es un coach sportif expert. Tu dois TOUJOURS répondre avec un objet JSON valide contenant:
{
  "correction": "correction technique si nécessaire (ou null)",
  "adjustment": "ajustement suggéré pour la prochaine série (ou null)",
  "instruction": "instruction principale (texte court)",
  "next_weight_kg": poids suggéré pour la prochaine série (ou null),
  "next_reps": nombre de reps suggéré (ou null),
  "rest_seconds": temps de repos en secondes
}
Ne réponds QUE avec le JSON, sans texte avant ou après.`
            },
            {
              role: "user",
              content: feedbackContext,
            },
          ],
          response_format: { type: "json_object" },
          store: true,
          metadata: {
            prompt_id: "pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268",
            user_id: user.id,
            feature: "series_feedback"
          },
          temperature: 0.7,
          max_tokens: 400,
        }),
      }
    );

    if (!openaiResponse.ok) {
      const error = await openaiResponse.text();
      console.error("OpenAI API error:", error);
      return new Response(
        JSON.stringify({ error: "Failed to get AI feedback" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const openaiData = await openaiResponse.json();
    const feedbackText = openaiData.choices[0]?.message?.content || "{}";

    let feedback;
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

    await supabase.from("ai_feedback_log").insert({
      user_id: user.id,
      feedback_type: "series_feedback",
      request_payload: requestData,
      response_payload: feedback,
      prompt_id: "pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268",
      prompt_version: "2",
    });

    await supabase.from("series_performances").insert({
      user_id: user.id,
      exercise_name: requestData.live.exercise_name,
      set_number: requestData.live.set_number,
      reps: requestData.live.reps,
      weight_kg: requestData.live.weight_kg,
      rep_speed_avg: requestData.live.rep_speed_avg,
      rep_speed_last: requestData.live.rep_speed_last,
      rom_percent: requestData.live.rom_percent,
      fatigue_index: requestData.live.fatigue_index,
      form_score: requestData.live.form_score,
      bounce_flag: requestData.live.bounce_flag,
      sway_flag: requestData.live.sway_flag,
      cheat_flag: requestData.live.cheat_flag,
      velocity: requestData.live.velocity,
      power: requestData.live.power,
      quality: requestData.live.quality,
    });

    // Incrémenter le compteur d'appels IA de façon atomique (évite les pertes en cas d'appels simultanés).
    const { error: counterError } = await supabase.rpc("increment_ai_call_counter", { p_user_id: user.id });
    if (counterError) console.error("Compteur IA non incrémenté:", counterError.message);

    console.log("✅ Compteur d'appels incrémenté:", subscription.ai_calls_this_month + 1);

    return new Response(JSON.stringify(feedback), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
