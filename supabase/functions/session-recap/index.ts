/**
 * Edge Function « session-recap » — formules Coach et Premium.
 * À la fin d'une séance, Claude analyse la séance enregistrée, la compare aux précédentes
 * et fixe les objectifs de la prochaine fois. Le récap est conservé dans l'historique
 * (colonne workout_history.ai_recap, que seul le serveur peut écrire).
 *
 * Corps attendu : { "history_id": "<id de la ligne workout_history>" }
 *            ou   { "test_session": { workout_name, duration_minutes, exercises } } pour une séance
 *                 de test au simulateur, qui n'est pas enregistrée (le récap ne l'est pas non plus).
 */
import {
  askClaude,
  authorize,
  type Context,
  corsHeaders,
  describeHistory,
  errorResponse,
  HttpError,
  json,
  logAndCount,
  MODELS,
  profileText,
  recentHistory,
} from "../_shared/common.ts";

const RECAP_SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string", description: "Titre court et positif" },
    summary: { type: "string", description: "2 à 3 phrases : ce qui a été fait et la comparaison avec les séances précédentes" },
    strengths: { type: "array", items: { type: "string" }, description: "1 à 3 points forts" },
    improvements: { type: "array", items: { type: "string" }, description: "1 à 3 points à améliorer, concrets" },
    next_targets: {
      type: "array",
      description: "Objectifs chiffrés pour la prochaine séance, exercices principaux",
      items: {
        type: "object",
        properties: {
          exercise: { type: "string" },
          target: { type: "string", description: "Par exemple « 4 × 8 à 62,5 kg » ou « 0,60 m/s à 80 kg »" },
        },
        required: ["exercise", "target"],
        additionalProperties: false,
      },
    },
    recovery_tip: { type: "string", description: "Un conseil de récupération simple" },
  },
  required: ["headline", "summary", "strengths", "improvements", "next_targets", "recovery_tip"],
  additionalProperties: false,
};

const TASK =
  "Tâche : récapitulatif de fin de séance. Suis la section « Fin de séance : récapitulatif » du guide. " +
  "Compare avec les séances précédentes du même nom ou contenant les mêmes exercices quand c'est possible. " +
  "Les objectifs de la prochaine fois sont réalistes et chiffrés (au plus 4).";

/** Texte envoyé à Claude : profil, séance détaillée (mesures du boîtier comprises), séances précédentes. */
async function recapContent(
  ctx: Context,
  // deno-lint-ignore no-explicit-any
  row: any,
  label: string,
  excludeId?: string,
): Promise<string> {
  const previous = await recentHistory(ctx, 6, excludeId);
  return [
    await profileText(ctx),
    "",
    `${label} (répétitions × charge par série ; entre crochets : vitesse moyenne, vitesse de chaque rep, perte de vitesse, demi-reps)`,
    describeHistory(row),
    "",
    previous.length ? `Séances précédentes :\n${previous.join("\n")}` : "Aucune séance précédente : c'est la première.",
  ].join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ctx = await authorize(req, "has_session_recap");
    const { history_id, test_session } = await req.json();
    if (!history_id && !test_session) throw new HttpError(400, "Séance introuvable.");

    if (test_session) {
      const row = {
        workout_name: String(test_session.workout_name ?? "Séance de test").slice(0, 120),
        workout_date: new Date().toISOString(),
        duration_minutes: Number(test_session.duration_minutes) || 0,
        total_volume: Number(test_session.total_volume) || 0,
        exercises: Array.isArray(test_session.exercises) ? test_session.exercises.slice(0, 20) : [],
      };
      const result = await askClaude<Record<string, unknown>>({
        model: MODELS.recap,
        task: TASK,
        messages: [{ role: "user", content: await recapContent(ctx, row, "Séance de TEST faite avec le simulateur (non enregistrée) — analyse-la normalement :") }],
        schema: RECAP_SCHEMA,
        maxTokens: 1500,
      });
      await logAndCount(ctx, "session_recap", { test_session: true }, result);
      return json({ ...result.data, created_at: new Date().toISOString() });
    }

    const { data: session } = await ctx.supabase
      .from("workout_history")
      .select("id, user_id, workout_name, workout_date, duration_minutes, total_volume, exercises, ai_recap")
      .eq("id", history_id)
      .maybeSingle();
    if (!session || session.user_id !== ctx.userId) throw new HttpError(404, "Séance introuvable.");

    // Déjà fait : on renvoie le récap existant sans le refacturer.
    if (session.ai_recap) return json(session.ai_recap);

    const content = await recapContent(ctx, session, "Séance qui vient de se terminer :", session.id);

    const result = await askClaude<Record<string, unknown>>({
      model: MODELS.recap,
      task: TASK,
      messages: [{ role: "user", content }],
      schema: RECAP_SCHEMA,
      maxTokens: 1500,
    });

    const recap = { ...result.data, created_at: new Date().toISOString() };

    await logAndCount(ctx, "session_recap", { history_id }, result, [
      ctx.supabase.from("workout_history").update({ ai_recap: recap }).eq("id", session.id),
    ]);

    return json(recap);
  } catch (error) {
    return errorResponse(error);
  }
});
