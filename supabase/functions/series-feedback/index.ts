/**
 * Edge Function « series-feedback » — formule Premium.
 * Après chaque série, Claude dit quoi faire à la série suivante (charge, répétitions, repos)
 * et corrige la technique si les mesures du boîtier le justifient.
 */
import {
  askClaude,
  authorize,
  describeHistory,
  errorResponse,
  fmt,
  json,
  logAndCount,
  MODELS,
  corsHeaders,
  profileText,
} from "../_shared/common.ts";

interface SeriesFeedbackRequest {
  live: {
    exercise_name: string;
    weight_kg: number;
    reps: number;
    set_number: number;
    target_reps?: number | null;
    tempo?: string | null;
    /** « ble » (vrai boîtier) ou « simulator » (test). Absent = comptage manuel. */
    source?: "ble" | "simulator";
    rep_velocities?: number[];
    best_velocity?: number;
    partial_reps?: number;
    tempo_score?: number | null;
    rep_speed_avg?: number;
    rep_speed_last?: number;
    rom_percent?: number;
    fatigue_index?: number;
    bounce_flag?: boolean;
    sway_flag?: boolean;
    velocity?: number;
    power?: number;
    quality?: number;
  };
  /** Ce qui est prévu ensuite dans la séance. */
  next?: {
    sets_remaining: number;
    planned_weight_kg: number | null;
    planned_reps: number | null;
    planned_rest_seconds: number | null;
    next_exercise?: string | null;
  };
  /** Séries déjà faites sur cet exercice pendant cette séance. */
  previous_sets?: Array<{
    reps: number;
    weight: number;
    velocity?: number | null;
    velocity_loss?: number | null;
    partial_reps?: number | null;
  }>;
  /** Décision du moteur MyRep (règles fixes appliquées par l'application). */
  engine?: {
    verdict: "increase" | "keep" | "decrease" | "technique";
    title: string;
    signals: string[];
    next_weight_kg: number | null;
    next_reps: number | null;
    extra_rest_seconds: number;
    basis: "sensor" | "reps";
  };
}

const FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    instruction: { type: "string", description: "Consigne principale, une phrase courte" },
    correction: { type: ["string", "null"], description: "Correction technique justifiée par une mesure, sinon null" },
    adjustment: { type: ["string", "null"], description: "Explication courte de l'ajustement proposé, sinon null" },
    next_weight_kg: { type: ["number", "null"], description: "Charge conseillée pour la série suivante, null si inchangée" },
    next_reps: { type: ["integer", "null"], description: "Répétitions conseillées pour la série suivante, null si inchangées" },
    rest_seconds: { type: "integer", description: "Repos conseillé avant la série suivante, entre 30 et 300" },
  },
  required: ["instruction", "correction", "adjustment", "next_weight_kg", "next_reps", "rest_seconds"],
  additionalProperties: false,
};

const TASK =
  "Tâche : conseil immédiat après une série, à lire pendant le repos. Suis les sections « Pendant la séance : conseil après une série », " +
  "« Entraînement basé sur la vitesse » et « Moteur de décision MyRep » du guide. Appuie-toi sur la courbe de vitesse répétition par répétition " +
  "et sur la comparaison avec les séries précédentes. " +
  "instruction : une phrase. correction : seulement si une mesure du boîtier la justifie. " +
  "next_weight_kg et next_reps : uniquement si tu conseilles de changer ce qui est prévu ; sinon null. " +
  "S'il ne reste aucune série sur cet exercice, donne un conseil pour l'exercice suivant ou la fin de séance.";

type Feedback = {
  instruction: string;
  correction: string | null;
  adjustment: string | null;
  next_weight_kg: number | null;
  next_reps: number | null;
  rest_seconds: number;
};

/** Retour neutre : l'application l'affiche sans bloquer la séance. */
const neutral = (instruction: string): Feedback => ({
  correction: null,
  adjustment: null,
  instruction,
  next_weight_kg: null,
  next_reps: null,
  rest_seconds: 90,
});

const round = (n: number, step: number) => Math.round(n / step) * step;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ctx = await authorize(req, "has_series_feedback");
    const request: SeriesFeedbackRequest = await req.json();
    const { live, next, previous_sets = [], engine } = request;
    if (!live?.exercise_name) return json(neutral(""), 400);

    // Dernière fois que cet exercice a été fait (10 dernières séances).
    const { data: lastRows } = await ctx.supabase
      .from("workout_history")
      .select("workout_name, workout_date, duration_minutes, total_volume, exercises")
      .eq("user_id", ctx.userId)
      .order("workout_date", { ascending: false })
      .limit(10);
    const lastTime = (lastRows ?? []).find((row) =>
      // deno-lint-ignore no-explicit-any
      Array.isArray(row.exercises) && row.exercises.some((e: any) => e.name?.toLowerCase() === live.exercise_name.toLowerCase())
    );

    const measured = live.velocity != null;
    const lines = [
      await profileText(ctx),
      "",
      `Série qui vient d'être faite : ${live.exercise_name}, série ${live.set_number}`,
      `- ${live.reps} répétitions${live.target_reps ? ` (objectif ${live.target_reps})` : ""} à ${live.weight_kg} kg`,
      live.tempo ? `- Tempo prévu : ${live.tempo}` : "",
      measured
        ? `Mesures du boîtier MyRep${live.source === "simulator" ? " (simulateur, à analyser normalement)" : ""} :`
        : "Pas de mesure du boîtier pour cette série.",
      live.rep_velocities?.length
        ? `- Vitesse de chaque répétition : ${live.rep_velocities.map((v) => v.toFixed(2)).join(" → ")} m/s`
        : "",
      live.velocity != null ? `- Vitesse moyenne : ${live.velocity.toFixed(2)} m/s` : "",
      live.best_velocity != null ? `- Meilleure répétition : ${live.best_velocity.toFixed(2)} m/s` : "",
      live.rep_speed_last != null ? `- Vitesse de la dernière répétition : ${live.rep_speed_last.toFixed(2)} m/s` : "",
      live.fatigue_index != null ? `- Perte de vitesse dans la série : ${live.fatigue_index} %` : "",
      live.power != null ? `- Puissance : ${live.power} W` : "",
      live.rom_percent != null ? `- Amplitude : ${live.rom_percent} % de la référence` : "",
      live.quality != null ? `- Qualité d'exécution : ${live.quality} %` : "",
      live.partial_reps ? `- Demi-répétitions : ${live.partial_reps}` : "",
      live.tempo_score != null ? `- Respect du tempo : ${live.tempo_score} %` : "",
      live.bounce_flag ? "- Rebond détecté en bas du mouvement" : "",
      live.sway_flag ? "- Balancement détecté" : "",
      previous_sets.length
        ? `Séries précédentes sur cet exercice aujourd'hui : ${
          previous_sets.map((s) =>
            `${s.reps}×${s.weight} kg` +
            (s.velocity != null ? ` @${s.velocity.toFixed(2)} m/s` : "") +
            (s.velocity_loss != null ? `, perte ${s.velocity_loss} %` : "") +
            (s.partial_reps ? `, ${s.partial_reps} demi-rep(s)` : "")
          ).join(" ; ")
        }`
        : "",
      next
        ? `Prévu ensuite : ${next.sets_remaining} série(s) restante(s) sur cet exercice` +
          (next.sets_remaining > 0
            ? `, ${fmt(next.planned_reps, " répétitions")} à ${fmt(next.planned_weight_kg, " kg")}, repos prévu ${fmt(next.planned_rest_seconds, " s")}`
            : `. Exercice suivant : ${fmt(next.next_exercise)}`)
        : "",
      lastTime ? `Dernière séance avec cet exercice :\n${describeHistory(lastTime)}` : "Première fois que cet exercice apparaît dans l'historique récent.",
      engine
        ? [
          `Décision du moteur MyRep : ${engine.title} (${engine.verdict}, d'après ${engine.basis === "sensor" ? "le boîtier" : "les répétitions"}).`,
          ...engine.signals.map((sig) => `- ${sig}`),
          `- Charge proposée : ${engine.next_weight_kg ?? "inchangée"}${engine.next_reps ? `, répétitions : ${engine.next_reps}` : ""}` +
          (engine.extra_rest_seconds ? `, repos +${engine.extra_rest_seconds} s` : ""),
        ].join("\n")
        : "",
    ].filter(Boolean);

    const result = await askClaude<Feedback>({
      model: MODELS.feedback,
      task: TASK,
      messages: [{ role: "user", content: lines.join("\n") }],
      schema: FEEDBACK_SCHEMA,
      maxTokens: 500,
    });

    // Garde-fous : valeurs plausibles et arrondies, quoi que réponde le modèle.
    const feedback = { ...result.data };
    feedback.rest_seconds = Math.min(300, Math.max(30, Math.round(feedback.rest_seconds || 90)));
    if (feedback.next_weight_kg != null) {
      const w = Math.max(0, feedback.next_weight_kg);
      feedback.next_weight_kg = w < 10 ? round(w, 1) : round(w, 2.5);
      // Jamais plus de +10 % d'une série à l'autre.
      if (live.weight_kg > 0 && w > live.weight_kg * 1.1) {
        feedback.next_weight_kg = round(live.weight_kg * 1.1, 2.5);
      }
    }
    if (feedback.next_reps != null) feedback.next_reps = Math.min(50, Math.max(1, Math.round(feedback.next_reps)));
    // Le moteur conseille de garder, baisser ou corriger : jamais plus lourd que sa proposition.
    if (engine && engine.verdict !== "increase" && feedback.next_weight_kg != null) {
      const ceiling = engine.next_weight_kg ?? live.weight_kg;
      if (feedback.next_weight_kg > ceiling) feedback.next_weight_kg = engine.next_weight_kg;
    }

    // Les séries du simulateur ne sont pas conservées comme performances.
    await logAndCount(ctx, "series_feedback", request, { ...result, data: feedback }, live.source === "simulator" ? [] : [
      ctx.supabase.from("series_performances").insert({
        user_id: ctx.userId,
        exercise_name: live.exercise_name,
        set_number: live.set_number,
        reps: live.reps,
        weight_kg: live.weight_kg,
        rep_speed_avg: live.rep_speed_avg,
        rep_speed_last: live.rep_speed_last,
        rom_percent: live.rom_percent,
        fatigue_index: live.fatigue_index,
        bounce_flag: live.bounce_flag,
        sway_flag: live.sway_flag,
        velocity: live.velocity,
        power: live.power,
        quality: live.quality,
      }),
    ]);

    return json(feedback);
  } catch (error) {
    return errorResponse(error, { ...neutral("") });
  }
});
