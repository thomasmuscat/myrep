/**
 * Code commun aux fonctions IA de MyRep : authentification, formule de l'utilisateur,
 * appel à Claude (API Messages, sortie JSON imposée, guide de coaching en cache).
 *
 * Secret obligatoire (Supabase > Edge Functions > Secrets) : ANTHROPIC_API_KEY.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import { COACH_GUIDE, COACH_GUIDE_VERSION } from "./coachGuide.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Modèles par défaut (modifiables sans toucher au code via les secrets du même nom). */
export const MODELS = {
  /** Conseil après chaque série : rapide et économique. */
  feedback: Deno.env.get("CLAUDE_MODEL_FEEDBACK") ?? "claude-haiku-5-5",
  /** Récap de fin de séance : analyse plus fine. */
  recap: Deno.env.get("CLAUDE_MODEL_RECAP") ?? "claude-sonnet-5-5",
  /** Coach IA et création de programmes. */
  coach: Deno.env.get("CLAUDE_MODEL_COACH") ?? "claude-sonnet-5-5",
};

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

export const fmt = (value: unknown, suffix = ""): string =>
  value === null || value === undefined || value === "" ? "non renseigné" : `${value}${suffix}`;

export type PlanFeature = "has_series_feedback" | "has_session_recap" | "has_session_generation";

export class HttpError extends Error {
  constructor(public status: number, message: string, public body: Record<string, unknown> = {}) {
    super(message);
  }
}

export interface Context {
  supabase: SupabaseClient;
  userId: string;
  planName: string;
}

/**
 * Vérifie le jeton de l'utilisateur, sa formule et son quota mensuel.
 * Lève une HttpError (401, 403 ou 429) avec un message lisible si l'accès est refusé.
 */
export async function authorize(req: Request, feature: PlanFeature): Promise<Context> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) throw new HttpError(401, "Connexion requise.");

  if (!Deno.env.get("ANTHROPIC_API_KEY")) {
    throw new HttpError(500, "Le coach IA n'est pas encore configuré (clé ANTHROPIC_API_KEY manquante).");
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) throw new HttpError(401, "Session expirée, reconnecte-toi.");

  const { data: subscription } = await supabase
    .from("user_ai_subscriptions")
    .select(
      "ai_calls_this_month, plan:ai_subscription_plans!user_ai_subscriptions_plan_id_fkey (name, display_name, max_ai_calls_per_month, has_series_feedback, has_session_recap, has_session_generation)",
    )
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // deno-lint-ignore no-explicit-any
  const plan = (subscription as any)?.plan;
  if (!subscription || !plan) throw new HttpError(403, "Aucun abonnement actif.");
  if (!plan[feature]) {
    const needed = feature === "has_series_feedback" ? "Premium" : "Coach";
    throw new HttpError(403, `Cette fonctionnalité est incluse dans la formule ${needed}.`, { required_plan: needed });
  }
  if (subscription.ai_calls_this_month >= plan.max_ai_calls_per_month) {
    throw new HttpError(429, "Tu as atteint la limite mensuelle de ta formule.");
  }

  return { supabase, userId: user.id, planName: plan.name };
}

export interface ClaudeResult<T> {
  data: T;
  model: string;
  usage: Record<string, number>;
}

/**
 * Appelle Claude avec le guide de coaching (mis en cache) et impose un schéma JSON à la réponse.
 * `task` précise ce qui est attendu pour cet appel ; `input` contient les données de l'utilisateur.
 */
export async function askClaude<T>(options: {
  model: string;
  task: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  schema: Record<string, unknown>;
  maxTokens: number;
}): Promise<ClaudeResult<T>> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: options.model,
      max_tokens: options.maxTokens,
      system: [
        // Bloc identique pour tous les appels : mis en cache, il coûte ~10× moins cher à relire.
        { type: "text", text: COACH_GUIDE, cache_control: { type: "ephemeral" } },
        { type: "text", text: options.task },
      ],
      messages: options.messages,
      output_config: { format: { type: "json_schema", schema: options.schema } },
    }),
  });

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("Claude API", response.status, JSON.stringify(body));
    const status = response.status === 429 || response.status === 529 ? 503 : 502;
    throw new HttpError(status, "Le coach IA est momentanément indisponible, réessaie dans un instant.");
  }
  if (body.stop_reason === "refusal" || body.stop_reason === "max_tokens") {
    console.error("Claude stop_reason", body.stop_reason);
    throw new HttpError(502, "Le coach IA n'a pas pu répondre correctement, réessaie.");
  }

  // deno-lint-ignore no-explicit-any
  const text = (body.content ?? []).find((block: any) => block.type === "text")?.text;
  if (!text) throw new HttpError(502, "Réponse vide du coach IA.");

  return { data: JSON.parse(text) as T, model: body.model ?? options.model, usage: body.usage ?? {} };
}

/** Journalise l'échange et décompte un appel. Un échec ici ne prive pas l'utilisateur de la réponse. */
export async function logAndCount(
  ctx: Context,
  feedbackType: "series_feedback" | "session_recap" | "build_session",
  request: unknown,
  result: ClaudeResult<unknown>,
  extra: Array<PromiseLike<unknown>> = [],
) {
  const results = await Promise.allSettled([
    ctx.supabase.from("ai_feedback_log").insert({
      user_id: ctx.userId,
      feedback_type: feedbackType,
      request_payload: request,
      response_payload: { ...(result.data as object), _usage: result.usage },
      prompt_version: `${COACH_GUIDE_VERSION}:${result.model}`,
    }),
    ctx.supabase.rpc("increment_ai_call_counter", { p_user_id: ctx.userId }),
    ...extra,
  ]);
  results.forEach((r) => r.status === "rejected" && console.error(feedbackType, r.reason));
}

/** Réponse d'erreur homogène pour l'application. */
export function errorResponse(error: unknown, fallback: Record<string, unknown> = {}) {
  if (error instanceof HttpError) {
    return json({ error: error.message, message: error.message, ...error.body, ...fallback }, error.status);
  }
  console.error(error);
  return json({ error: "Erreur interne", message: "Erreur interne du coach IA.", ...fallback }, 500);
}

// deno-lint-ignore no-explicit-any
type HistoryRow = { workout_name: string; workout_date: string; duration_minutes: number; total_volume: number; exercises: any };

/** Dernières séances de l'utilisateur, résumées en texte pour Claude. */
export async function recentHistory(ctx: Context, limit = 6, excludeId?: string): Promise<string[]> {
  let query = ctx.supabase
    .from("workout_history")
    .select("id, workout_name, workout_date, duration_minutes, total_volume, exercises")
    .eq("user_id", ctx.userId)
    .order("workout_date", { ascending: false })
    .limit(limit + 1);
  if (excludeId) query = query.neq("id", excludeId);
  const { data } = await query;
  return ((data ?? []) as HistoryRow[]).slice(0, limit).map(describeHistory);
}

/** Mesures du boîtier pour une série, en texte compact (vide sans boîtier). */
// deno-lint-ignore no-explicit-any
export function describeSensor(sensor: any): string {
  if (!sensor || typeof sensor.meanVelocity !== "number") return "";
  const parts = [`${sensor.meanVelocity.toFixed(2)} m/s`];
  if (Array.isArray(sensor.repVelocities) && sensor.repVelocities.length) {
    parts.push(`reps ${sensor.repVelocities.map((v: number) => v.toFixed(2)).join("/")}`);
  }
  parts.push(`perte ${sensor.velocityLossPercent} %`);
  if (sensor.partialReps) parts.push(`${sensor.partialReps} demi-rep(s)`);
  if (typeof sensor.romPercent === "number" && sensor.romPercent < 90) parts.push(`amplitude ${sensor.romPercent} %`);
  if (sensor.source === "simulator") parts.push("simulateur");
  return ` [${parts.join(", ")}]`;
}

export function describeHistory(row: HistoryRow): string {
  const date = String(row.workout_date).slice(0, 10);
  // deno-lint-ignore no-explicit-any
  const exercises = (Array.isArray(row.exercises) ? row.exercises : []).map((e: any) => {
    const sets = Array.isArray(e.performed_sets) && e.performed_sets.length
      // deno-lint-ignore no-explicit-any
      ? e.performed_sets.map((s: any) => `${s.reps}×${s.weight}kg${describeSensor(s.sensor)}`).join(", ")
      : `${e.sets}×${e.reps} à ${e.weight} kg`;
    return `${e.name} [${sets}]`;
  });
  return `- ${date} « ${row.workout_name} » (${row.duration_minutes} min, volume ${Math.round(Number(row.total_volume) || 0)} kg) : ${exercises.join(" ; ")}`;
}

/** Profil de l'utilisateur (tables profiles + user_profiles_extended), en texte. */
export async function profileText(ctx: Context): Promise<string> {
  const [{ data: base }, { data: ext }] = await Promise.all([
    ctx.supabase.from("profiles").select("age, weight, height, fitness_level, goals").eq("id", ctx.userId).maybeSingle(),
    ctx.supabase.from("user_profiles_extended").select("*").eq("user_id", ctx.userId).maybeSingle(),
  ]);
  const goal = ext?.goal ?? (Array.isArray(base?.goals) ? base.goals.join(", ") : null);
  return [
    "Profil de l'utilisateur :",
    `- Âge : ${fmt(ext?.age ?? base?.age, " ans")}`,
    `- Poids : ${fmt(ext?.body_weight_kg ?? ext?.weight_kg ?? base?.weight, " kg")}, taille : ${fmt(ext?.height_cm ?? base?.height, " cm")}`,
    `- Niveau : ${fmt(ext?.fitness_level ?? base?.fitness_level)}`,
    `- Objectif : ${fmt(goal)}`,
    ext?.training_frequency ? `- Fréquence habituelle : ${ext.training_frequency} séances par semaine` : "",
    ext?.available_equipment?.length ? `- Matériel : ${ext.available_equipment.join(", ")}` : "",
    ext?.injuries ? `- Contraintes / blessures signalées : ${ext.injuries}` : "",
  ].filter(Boolean).join("\n");
}
