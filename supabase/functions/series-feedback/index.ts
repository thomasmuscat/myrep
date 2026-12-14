/**
 * Edge Function « series-feedback » — conseil de l'IA après une série.
 *
 * Appelée par l'application (components/OpenAICoachingService.ts) avec le jeton de
 * l'utilisateur connecté. Vérifie l'abonnement et le quota, interroge OpenAI, puis
 * décompte un appel.
 *
 * Secrets à définir dans Supabase (Edge Functions > Secrets) :
 *   OPENAI_API_KEY            obligatoire
 *   OPENAI_MODEL_FEEDBACK     facultatif, défaut « gpt-6-luna » (rapide et économique)
 */
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import OpenAI from "npm:openai@7.74.0";

const MODEL = Deno.env.get("OPENAI_MODEL_FEEDBACK") ?? "gpt-6-luna";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Retour neutre : l'application l'affiche sans bloquer la séance. */
const neutral = (instruction: string) => ({
  correction: null,
  adjustment: null,
  instruction,
  next_weight_kg: null,
  next_reps: null,
  rest_seconds: 90,
});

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

interface SeriesFeedbackRequest {
  user: {
    age: number | null;
    fitness_level: string | null;
    goal: string | null;
    injuries?: string;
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

/** Réponse imposée au modèle (sortie structurée stricte : toujours du JSON valide). */
const FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    correction: { type: ["string", "null"], description: "Correction technique, ou null" },
    adjustment: { type: ["string", "null"], description: "Ajustement pour la série suivante, ou null" },
    instruction: { type: "string", description: "Consigne principale, une phrase courte" },
    next_weight_kg: { type: ["number", "null"] },
    next_reps: { type: ["integer", "null"] },
    rest_seconds: { type: "integer" },
  },
  required: ["correction", "adjustment", "instruction", "next_weight_kg", "next_reps", "rest_seconds"],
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

    // Abonnement et quota
    const { data: subscription } = await supabase
      .from("user_ai_subscriptions")
      .select("ai_calls_this_month, plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (has_series_feedback, max_ai_calls_per_month)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // deno-lint-ignore no-explicit-any
    const plan = (subscription as any)?.plan;
    if (!subscription || !plan) {
      return json({ error: "No active subscription", ...neutral("Aucun abonnement actif pour le coaching IA.") }, 403);
    }
    if (!plan.has_series_feedback) {
      return json({ error: "Feature not available", ...neutral("L'analyse des séries n'est pas incluse dans votre offre.") }, 403);
    }
    if (subscription.ai_calls_this_month >= plan.max_ai_calls_per_month) {
      return json(
        { error: "Monthly limit reached", ...neutral(`Limite mensuelle atteinte (${plan.max_ai_calls_per_month} analyses).`) },
        429
      );
    }

    const { user: profile, live }: SeriesFeedbackRequest = await req.json();

    const lines = [
      "Profil :",
      `- Âge : ${fmt(profile?.age, " ans")}`,
      `- Niveau : ${fmt(profile?.fitness_level)}`,
      `- Objectif : ${fmt(profile?.goal)}`,
      profile?.injuries ? `- Contraintes : ${profile.injuries}` : "",
      "",
      "Série terminée :",
      `- ${live.exercise_name}, série ${live.set_number}`,
      `- ${live.reps} répétitions à ${live.weight_kg} kg`,
      live.velocity != null ? `- Vitesse moyenne : ${live.velocity.toFixed(2)} m/s` : "",
      live.power != null ? `- Puissance : ${live.power} W` : "",
      live.quality != null ? `- Qualité d'exécution : ${live.quality} %` : "",
      live.rom_percent != null ? `- Amplitude : ${live.rom_percent} % de la référence` : "",
      live.fatigue_index != null ? `- Perte de vitesse dans la série : ${live.fatigue_index} %` : "",
      live.bounce_flag ? "- Rebond détecté en bas du mouvement" : "",
      live.sway_flag ? "- Balancement détecté" : "",
    ].filter(Boolean);

    const openai = new OpenAI({ apiKey: openaiApiKey });
    const response = await openai.responses.create({
      model: MODEL,
      input: [
        {
          role: "system",
          content:
            "Tu es un coach de musculation. Donne un retour bref et concret, en français, sur la série " +
            "qui vient d'être faite, et ajuste la série suivante. Ne propose une nouvelle charge que si " +
            "les données le justifient. Ne donne jamais de conseil médical.",
        },
        { role: "user", content: lines.join("\n") },
      ],
      text: { format: { type: "json_schema", name: "series_feedback", strict: true, schema: FEEDBACK_SCHEMA } },
      max_output_tokens: 400,
      store: false,
    });

    if (response.status === "incomplete") {
      return json(neutral(""), 200);
    }

    const feedback = JSON.parse(response.output_text);

    // Journal et décompte (en parallèle ; un échec ici ne doit pas priver l'utilisateur du conseil).
    const results = await Promise.allSettled([
      supabase.from("ai_feedback_log").insert({
        user_id: user.id,
        feedback_type: "series_feedback",
        request_payload: { user: profile, live },
        response_payload: feedback,
        prompt_version: `3:${MODEL}`,
      }),
      supabase.from("series_performances").insert({
        user_id: user.id,
        exercise_name: live.exercise_name,
        set_number: live.set_number,
        reps: live.reps,
        weight_kg: live.weight_kg,
        rep_speed_avg: live.rep_speed_avg,
        rep_speed_last: live.rep_speed_last,
        rom_percent: live.rom_percent,
        fatigue_index: live.fatigue_index,
        form_score: live.form_score,
        bounce_flag: live.bounce_flag,
        sway_flag: live.sway_flag,
        cheat_flag: live.cheat_flag,
        velocity: live.velocity,
        power: live.power,
        quality: live.quality,
      }),
      supabase.rpc("increment_ai_call_counter", { p_user_id: user.id }),
    ]);
    results.forEach((r) => r.status === "rejected" && console.error("series-feedback:", r.reason));

    return json(feedback);
  } catch (error) {
    console.error("series-feedback:", error);
    return json({ error: error instanceof Error ? error.message : "Erreur interne" }, 500);
  }
});
