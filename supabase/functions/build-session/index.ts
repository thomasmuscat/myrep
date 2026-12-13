import { createClient } from "npm:@supabase/supabase-js@2.95.3";

/** Affiche « non renseigné » plutôt que « null ans » / « undefinedkg » dans le prompt. */
const fmt = (value: unknown, suffix = ""): string =>
  value === null || value === undefined || value === "" ? "non renseigné" : `${value}${suffix}`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface BuildSessionRequest {
  type: "BUILD_SESSION";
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
  constraints: {
    available_time_min: number;
    equipment: string[];
    priority?: string[];
    avoid?: string[];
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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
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

    const authHeader = req.headers.get("Authorization");
    console.log("🔑 Authorization header présent:", !!authHeader);

    if (!authHeader) {
      return new Response(
        JSON.stringify({
          error: "Authorization header required",
          message: "Vous devez être connecté pour utiliser cette fonctionnalité."
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    console.log("🔑 Token extrait (30 premiers chars):", token.substring(0, 30) + "...");

    // Créer un client avec le service role key pour validation et opérations
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
      },
    });

    // Valider le JWT
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    console.log("👤 Résultat getUser:", {
      hasUser: !!user,
      userId: user?.id,
      hasError: !!userError,
      errorMessage: userError?.message
    });

    if (userError || !user) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Session invalide ou expirée. Veuillez vous reconnecter.",
          details: userError?.message
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("✅ Utilisateur authentifié - Génération de séance autorisée");

    // Contrôle d'accès côté serveur : auparavant cette fonction ne vérifiait ni
    // l'abonnement ni le quota, et le compteur n'était jamais incrémenté.
    const { data: subscription } = await supabase
      .from("user_ai_subscriptions")
      .select("id, ai_calls_this_month, plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (has_session_generation, max_ai_calls_per_month, display_name)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const plan = (subscription as any)?.plan;
    if (!subscription || !plan?.has_session_generation) {
      return new Response(
        JSON.stringify({
          error: "Feature not available in your plan",
          message: "La génération de séances par l'IA est incluse dans l'abonnement Pro.",
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (subscription.ai_calls_this_month >= plan.max_ai_calls_per_month) {
      return new Response(
        JSON.stringify({
          error: "Monthly limit reached",
          message: `Limite mensuelle atteinte (${plan.max_ai_calls_per_month} analyses).`,
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const requestData: BuildSessionRequest = await req.json();

    const historyContext = requestData.history?.last_sessions
      ? `\n\nHistorique récent (${requestData.history.last_sessions.length} séances):
${requestData.history.last_sessions.map((s, i) => `
Séance ${i + 1} (${s.date}):
- Durée: ${s.duration_minutes}min
- Volume: ${s.total_volume}kg
- Exercices: ${s.exercises.map(e => `${e.name} ${e.sets}x${e.reps} @ ${e.weight}kg`).join(", ")}
`).join("\n")}`
      : "";

    // Préparer le contexte utilisateur pour le prompt ChatGPT
    const userContext = `
Profil utilisateur:
- Âge: ${fmt(requestData.user.age, " ans")}
- Taille: ${fmt(requestData.user.height_cm, " cm")}
- Poids: ${fmt(requestData.user.weight_kg, " kg")}
- Niveau: ${fmt(requestData.user.fitness_level)}
- Objectif: ${fmt(requestData.user.goal)}
- Fréquence: ${fmt(requestData.user.training_frequency, "x/semaine")}
${requestData.user.injuries ? `- Contraintes: ${requestData.user.injuries}` : ""}
- Matériel disponible: ${(requestData.constraints.equipment ?? []).join(", ") || "Complet"}

Contraintes pour cette séance:
- Temps disponible: ${requestData.constraints.available_time_min} minutes
${requestData.constraints.priority ? `- Groupes musculaires prioritaires: ${requestData.constraints.priority.join(", ")}` : ""}
${requestData.constraints.avoid ? `- À éviter: ${requestData.constraints.avoid.join(", ")}` : ""}
${historyContext}

Crée-moi une séance d'entraînement personnalisée complète selon ce profil.`;

    console.log("📤 Appel OpenAI...");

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
  "session_name": "nom de la séance",
  "estimated_duration_min": durée en minutes,
  "warmup": {
    "duration_min": durée échauffement,
    "exercises": ["exercice1", "exercice2"]
  },
  "main_exercises": [
    {
      "name": "nom exercice",
      "sets": nombre de séries,
      "reps": "nombre de reps ou format (ex: 8-10)",
      "weight_kg": poids en kg,
      "rpe": 1-10,
      "tempo": "format 3010",
      "rest_seconds": repos en secondes,
      "notes": "instructions"
    }
  ],
  "progression_plan": "plan de progression",
  "coaching_notes": "notes du coach"
}
Ne réponds QUE avec le JSON, sans texte avant ou après.`
            },
            {
              role: "user",
              content: userContext,
            },
          ],
          response_format: { type: "json_object" },
          store: true,
          metadata: {
            prompt_id: "pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268",
            user_id: user.id,
            feature: "build_session"
          },
          temperature: 0.8,
          max_tokens: 2500,
        }),
      }
    );

    console.log("📥 Réponse OpenAI - Status:", openaiResponse.status);

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error("❌ OpenAI API error:", errorText);

      let errorDetails;
      try {
        const errorJson = JSON.parse(errorText);
        errorDetails = errorJson.error?.message || errorJson.message || errorText;
      } catch {
        errorDetails = errorText;
      }

      return new Response(
        JSON.stringify({
          error: "Failed to generate session from OpenAI",
          details: errorDetails,
          status: openaiResponse.status
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const openaiData = await openaiResponse.json();
    console.log("📦 Réponse OpenAI complète:", JSON.stringify(openaiData, null, 2));

    const sessionText = openaiData.choices[0]?.message?.content || "{}";
    console.log("📝 Contenu de la réponse:", sessionText);

    let session;
    try {
      session = JSON.parse(sessionText);
      console.log("✅ Session parsée avec succès:", JSON.stringify(session, null, 2));
    } catch (parseError) {
      console.error("❌ Erreur de parsing:", parseError);
      console.error("❌ Texte brut reçu:", sessionText);
      return new Response(
        JSON.stringify({
          error: "Failed to parse AI response",
          details: "OpenAI n'a pas retourné du JSON valide",
          rawResponse: sessionText.substring(0, 500)
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Enregistrer le feedback pour analyse
    await supabase.from("ai_feedback_log").insert({
      user_id: user.id,
      feedback_type: "build_session",
      request_payload: requestData,
      response_payload: session,
      prompt_id: "pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268",
      prompt_version: "2",
    });

    console.log("✅ Séance générée avec succès");

    const { error: counterError } = await supabase.rpc("increment_ai_call_counter", { p_user_id: user.id });
    if (counterError) console.error("Compteur IA non incrémenté:", counterError.message);

    return new Response(JSON.stringify(session), {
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
