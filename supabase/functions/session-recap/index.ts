/**
 * Edge Function « session-recap » — formules Coach et Premium.
 * À la fin d'une séance, Claude analyse la séance enregistrée, la compare aux précédentes
 * et fixe les objectifs de la prochaine fois. Le récap est conservé dans l'historique
 * (colonne workout_history.ai_recap, que seul le serveur peut écrire).
 *
 * Corps attendu : { "history_id": "<id de la ligne workout_history>" }
 */
import {
  askClaude,
  authorize,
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ctx = await authorize(req, "has_session_recap");
    const { history_id } = await req.json();
    if (!history_id) throw new HttpError(400, "Séance introuvable.");

    const { data: session } = await ctx.supabase
      .from("workout_history")
      .select("id, user_id, workout_name, workout_date, duration_minutes, total_volume, exercises, ai_recap")
      .eq("id", history_id)
      .maybeSingle();
    if (!session || session.user_id !== ctx.userId) throw new HttpError(404, "Séance introuvable.");

    // Déjà fait : on renvoie le récap existant sans le refacturer.
    if (session.ai_recap) return json(session.ai_recap);

    const previous = await recentHistory(ctx, 6, session.id);
    const content = [
      await profileText(ctx),
      "",
      "Séance qui vient de se terminer (répétitions × charge par série ; vitesse si mesurée par le boîtier) :",
      describeHistory(session),
      "",
      previous.length ? `Séances précédentes :\n${previous.join("\n")}` : "Aucune séance précédente : c'est la première.",
    ].join("\n");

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
