/**
 * Edge Function « build-session » — l'IA compose une séance personnalisée.
 *
 * Appelée par l'écran Coach IA (app/workout/ai-coach.tsx) avec le jeton de l'utilisateur.
 * Réservée aux offres qui incluent la génération de séances ; décompte un appel.
 *
 * Secrets à définir dans Supabase (Edge Functions > Secrets) :
 *   OPENAI_API_KEY           obligatoire
 *   OPENAI_MODEL_SESSION     facultatif, défaut « gpt-6.2-sol » (bon équilibre qualité / coût)
 */
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import OpenAI from "npm:openai@7.74.0";

const MODEL = Deno.env.get("OPENAI_MODEL_SESSION") ?? "gpt-6.2-sol";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Clé serveur : nouvelle clé secrète Supabase, ou ancienne clé service_role à défaut. */
function serverKey(): string {
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeys) {
    try {
      return JSON.parse(secretKeys).default;
    } catch {
      /* format inattendu : on retombe sur l'ancienne clé */
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}

const fmt = (value: unknown, suffix = ""): string =>
  value === null || value === undefined || value === "" ? "non renseigné" : `${value}${suffix}`;

interface BuildSessionRequest {
  user: {
    age: number | null;
    height_cm: number | null;
    weight_kg: number | null;
    fitness_level: string | null;
    goal: string | null;
    training_frequency: number | null;
    injuries?: string;
  };
  history?: {
    last_sessions: Array<{
      date: string;
      exercises: Array<{ name: string; sets: number; reps: number; weight: number }>;
      duration_minutes: number;
      total_volume: number;
    }>;
  };
  constraints: {
    available_time_min: number;
    equipment?: string[];
    priority?: string[];
    avoid?: string[];
  };
}

const SESSION_SCHEMA = {
  type: "object",
  properties: {
    session_name: { type: "string" },
    estimated_duration_min: { type: "integer" },
    warmup: {
      type: "object",
      properties: {
        duration_min: { type: "integer" },
        exercises: { type: "array", items: { type: "string" } },
      },
      required: ["duration_min", "exercises"],
      additionalProperties: false,
    },
    main_exercises: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          sets: { type: "integer" },
          reps: { type: "string", description: "Nombre ou fourchette, ex. « 10 » ou « 8-10 »" },
          weight_kg: { type: "number", description: "0 pour le poids du corps" },
          rpe: { type: "integer" },
          tempo: { type: "string", description: "Format excentrique-pause-concentrique-pause, ex. « 3-1-1-0 »" },
          rest_seconds: { type: "integer" },
          notes: { type: "string" },
        },
        required: ["name", "sets", "reps", "weight_kg", "rpe", "tempo", "rest_seconds", "notes"],
        additionalProperties: false,
      },
    },
    progression_plan: { type: "string" },
    coaching_notes: { type: "string" },
  },
  required: ["session_name", "estimated_duration_min", "warmup", "main_exercises", "progression_plan", "coaching_notes"],
  additionalProperties: false,
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    if (!token) return json({ error: "Authorization header required" }, 401);

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiApiKey) return json({ error: "OPENAI_API_KEY manquante dans les secrets Supabase" }, 500);

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), {
      auth: { persistSession: false },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    const { data: subscription } = await supabase
      .from("user_ai_subscriptions")
      .select("ai_calls_this_month, plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (has_session_generation, max_ai_calls_per_month)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // deno-lint-ignore no-explicit-any
    const plan = (subscription as any)?.plan;
    if (!subscription || !plan?.has_session_generation) {
      return json({ error: "Feature not available", message: "La génération de séances par l'IA est incluse dans l'offre Pro." }, 403);
    }
    if (subscription.ai_calls_this_month >= plan.max_ai_calls_per_month) {
      return json({ error: "Monthly limit reached", message: `Limite mensuelle atteinte (${plan.max_ai_calls_per_month} analyses).` }, 429);
    }

    const request: BuildSessionRequest = await req.json();
    const { user: profile, constraints } = request;
    const sessions = request.history?.last_sessions ?? [];

    const prompt = [
      "Profil :",
      `- Âge : ${fmt(profile?.age, " ans")}, taille : ${fmt(profile?.height_cm, " cm")}, poids : ${fmt(profile?.weight_kg, " kg")}`,
      `- Niveau : ${fmt(profile?.fitness_level)}, objectif : ${fmt(profile?.goal)}`,
      `- Fréquence : ${fmt(profile?.training_frequency, " séances/semaine")}`,
      profile?.injuries ? `- Contraintes : ${profile.injuries}` : "",
      "",
      "Séance demandée :",
      `- Durée disponible : ${constraints.available_time_min} min`,
      `- Matériel : ${(constraints.equipment ?? []).join(", ") || "salle complète"}`,
      constraints.priority?.length ? `- Priorités : ${constraints.priority.join(", ")}` : "",
      constraints.avoid?.length ? `- À éviter : ${constraints.avoid.join(", ")}` : "",
      sessions.length ? "\nDernières séances :" : "",
      ...sessions.map(
        (s) =>
          `- ${s.date} (${s.duration_minutes} min) : ` +
          s.exercises.map((e) => `${e.name} ${e.sets}×${e.reps} à ${e.weight} kg`).join(", ")
      ),
    ].filter(Boolean);

    const openai = new OpenAI({ apiKey: openaiApiKey });
    const response = await openai.responses.create({
      model: MODEL,
      input: [
        {
          role: "system",
          content:
            "Tu es un coach de musculation. Compose une séance complète, réaliste et sûre, en français, " +
            "adaptée au profil et à l'historique (progression raisonnable des charges). " +
            "Les charges sont en kg ; utilise 0 pour un exercice au poids du corps.",
        },
        { role: "user", content: prompt.join("\n") },
      ],
      text: { format: { type: "json_schema", name: "workout_session", strict: true, schema: SESSION_SCHEMA } },
      max_output_tokens: 3000,
      store: false,
    });

    if (response.status === "incomplete") {
      return json({ error: "Réponse IA incomplète", message: "La séance n'a pas pu être générée, réessayez." }, 502);
    }

    const session = JSON.parse(response.output_text);

    const results = await Promise.allSettled([
      supabase.from("ai_feedback_log").insert({
        user_id: user.id,
        feedback_type: "build_session",
        request_payload: request,
        response_payload: session,
        prompt_version: `3:${MODEL}`,
      }),
      supabase.rpc("increment_ai_call_counter", { p_user_id: user.id }),
    ]);
    results.forEach((r) => r.status === "rejected" && console.error("build-session:", r.reason));

    return json(session);
  } catch (error) {
    console.error("build-session:", error);
    return json({ error: error instanceof Error ? error.message : "Erreur interne" }, 500);
  }
});
