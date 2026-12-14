/**
 * Edge Function « build-session » — le coach IA (formules Coach et Premium).
 *
 * Conversation avec Claude, spécialiste musculation. Selon la demande, il répond, pose une
 * question indispensable, ou crée un programme (une séance seule ou plusieurs semaines)
 * dans un format que l'application enregistre directement dans « Mes séances ».
 *
 * Corps attendu : { "messages": [{ "role": "user" | "assistant", "content": "..." }] }
 */
import {
  askClaude,
  authorize,
  corsHeaders,
  errorResponse,
  HttpError,
  json,
  logAndCount,
  MODELS,
  profileText,
  recentHistory,
} from "../_shared/common.ts";

const EXERCISE = {
  type: "object",
  properties: {
    name: { type: "string" },
    sets: { type: "integer" },
    reps: { type: "integer", description: "Répétitions cibles" },
    rep_range: { type: "string", description: "Fourchette, ex. « 8-10 », ou le même nombre que reps" },
    weight_kg: { type: "number", description: "0 pour le poids du corps" },
    rpe: { type: "integer" },
    tempo: { type: "string", description: "Format 3-1-1-0" },
    rest_seconds: { type: "integer" },
    notes: { type: "string" },
  },
  required: ["name", "sets", "reps", "rep_range", "weight_kg", "rpe", "tempo", "rest_seconds", "notes"],
  additionalProperties: false,
};

const PROGRAM = {
  type: "object",
  properties: {
    name: { type: "string" },
    goal: { type: "string" },
    description: { type: "string", description: "2 phrases maximum" },
    weeks: { type: "integer", description: "1 à 12" },
    sessions: {
      type: "array",
      description: "Séances types d'une semaine, dans l'ordre (1 à 6)",
      items: {
        type: "object",
        properties: {
          day: { type: "integer", description: "1 = première séance de la semaine" },
          name: { type: "string" },
          focus: { type: "string" },
          estimated_duration_min: { type: "integer" },
          warmup: { type: "string" },
          exercises: { type: "array", items: EXERCISE },
        },
        required: ["day", "name", "focus", "estimated_duration_min", "warmup", "exercises"],
        additionalProperties: false,
      },
    },
    progression: {
      type: "array",
      description: "Une entrée par semaine, de la semaine 1 à la dernière",
      items: {
        type: "object",
        properties: {
          week: { type: "integer" },
          focus: { type: "string" },
          load_change_percent: { type: "number", description: "Variation de charge par rapport aux séances types, ex. 0, 2.5, -10" },
          sets_change: { type: "integer", description: "Séries à ajouter (+) ou retirer (-) à chaque exercice" },
          deload: { type: "boolean" },
        },
        required: ["week", "focus", "load_change_percent", "sets_change", "deload"],
        additionalProperties: false,
      },
    },
  },
  required: ["name", "goal", "description", "weeks", "sessions", "progression"],
  additionalProperties: false,
};

const AGENT_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "Message affiché dans la conversation, court" },
    program: { anyOf: [{ type: "null" }, PROGRAM] },
  },
  required: ["reply", "program"],
  additionalProperties: false,
};

const TASK =
  "Tâche : tu es le coach IA dans la conversation de l'application. Réponds au dernier message de l'utilisateur. " +
  "S'il demande une séance ou un programme, crée-le dans « program » en suivant les sections « Construction d'une séance », " +
  "« Charges proposées », « Progression sur plusieurs semaines » et « Création de programmes » du guide, et présente-le " +
  "en 2 à 4 phrases dans « reply » (hypothèses faites, logique de progression). Sinon, program = null et tu réponds dans « reply ». " +
  "N'écris jamais le détail des exercices dans « reply » : l'application affiche le programme.";

// deno-lint-ignore no-explicit-any
type Program = any;

const clamp = (n: unknown, min: number, max: number, fallback: number) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};

/** Garde-fous : valeurs plausibles, progression complète et triée, quoi que réponde le modèle. */
function normalizeProgram(program: Program): Program | null {
  if (!program || !Array.isArray(program.sessions) || program.sessions.length === 0) return null;
  const weeks = clamp(program.weeks, 1, 12, 1);
  const sessions = program.sessions.slice(0, 6).map((s: Program, i: number) => ({
    ...s,
    day: i + 1,
    estimated_duration_min: clamp(s.estimated_duration_min, 10, 180, 60),
    exercises: (Array.isArray(s.exercises) ? s.exercises : []).slice(0, 12).map((e: Program) => ({
      ...e,
      sets: clamp(e.sets, 1, 10, 3),
      reps: clamp(e.reps, 1, 50, 10),
      weight_kg: Math.max(0, Number(e.weight_kg) || 0),
      rpe: clamp(e.rpe, 5, 10, 8),
      rest_seconds: clamp(e.rest_seconds, 20, 360, 90),
    })),
  })).filter((s: Program) => s.exercises.length > 0);
  if (sessions.length === 0) return null;

  const byWeek = new Map<number, Program>();
  for (const p of Array.isArray(program.progression) ? program.progression : []) byWeek.set(Number(p.week), p);
  const progression = Array.from({ length: weeks }, (_, i) => {
    const p = byWeek.get(i + 1);
    return {
      week: i + 1,
      focus: p?.focus ?? "",
      load_change_percent: Math.min(20, Math.max(-30, Number(p?.load_change_percent) || 0)),
      sets_change: clamp(p?.sets_change, -3, 3, 0),
      deload: Boolean(p?.deload),
    };
  });

  return { ...program, weeks, sessions, progression };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ctx = await authorize(req, "has_session_generation");
    const body = await req.json();
    const messages = (Array.isArray(body?.messages) ? body.messages : [])
      // deno-lint-ignore no-explicit-any
      .filter((m: any) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-12)
      // deno-lint-ignore no-explicit-any
      .map((m: any) => ({ role: m.role, content: m.content.slice(0, m.role === "user" ? 2000 : 6000) }));
    // La conversation doit commencer par l'utilisateur et finir par lui.
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== "user") {
      throw new HttpError(400, "Écris ta demande au coach.");
    }

    const history = await recentHistory(ctx, 8);
    const context = [
      await profileText(ctx),
      history.length ? `Dernières séances :\n${history.join("\n")}` : "Aucune séance dans l'historique pour l'instant.",
      `Date du jour : ${new Date().toISOString().slice(0, 10)}`,
    ].join("\n\n");
    // Le contexte est placé en tête du premier message de l'utilisateur.
    messages[0] = { role: "user", content: `${context}\n\n---\n\n${messages[0].content}` };

    const result = await askClaude<{ reply: string; program: Program | null }>({
      model: MODELS.coach,
      task: TASK,
      messages,
      schema: AGENT_SCHEMA,
      maxTokens: 8000,
    });

    const response = { reply: result.data.reply, program: normalizeProgram(result.data.program) };
    await logAndCount(ctx, "build_session", { messages: body?.messages?.slice(-12) }, { ...result, data: response });
    return json(response);
  } catch (error) {
    return errorResponse(error);
  }
});
