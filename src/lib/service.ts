/**
 * Couche service : orchestre sécurité → moteur pédagogique → IA (optionnelle) → persistance.
 * Utilisée par les routes API et testée directement.
 */
import { MA_PRIMARY, getSkill } from "@/curriculum/ma/program";
import type { Lang } from "@/curriculum/types";
import { createSession, tutorStep, t, type Action, type Mode, type Session, type TutorMessage } from "@/engine/tutor";
import { exerciseFromData, parseAnswer } from "@/engine/exercises";
import { level, type Model, type SkillState } from "@/engine/learner";
import { buildStudyPlan } from "@/engine/placement";
import { analyzeChildInput, SAFE_REPLIES } from "@/lib/safety/filter";
import { answerFreeQuestion, homeworkToGenerator, type HomeworkItem } from "@/lib/ai/tutorAi";
import { isAiEnabled } from "@/lib/ai/client";
import { DAILY_BUDGET_USD } from "@/lib/ai/models";
import { newId } from "@/lib/auth";
import { q } from "@/lib/db";

const skills = MA_PRIMARY.skills;

export async function loadModel(childId: string): Promise<Model> {
  const m: Model = {};
  for (const r of await q.all("SELECT skill_id, state FROM skill_states WHERE child_id = ?", childId)) m[String(r.skill_id)] = JSON.parse(String(r.state)) as SkillState;
  return m;
}
async function saveModel(childId: string, m: Model) {
  const rows = Object.entries(m);
  if (!rows.length) return;
  // Une seule requête (moins d'allers-retours, une seule écriture pour le stockage Netlify).
  await q.run(
    `INSERT INTO skill_states (child_id, skill_id, state) VALUES ${rows.map(() => "(?,?,?)").join(",")} ON CONFLICT(child_id, skill_id) DO UPDATE SET state = excluded.state`,
    ...rows.flatMap(([id, st]) => [childId, id, JSON.stringify(st)]),
  );
}
async function loadSession(childId: string, id: string): Promise<Session | null> {
  const r = await q.get("SELECT state FROM tutor_sessions WHERE id = ? AND child_id = ?", id, childId);
  return r ? (JSON.parse(String(r.state)) as Session) : null;
}
async function saveSession(s: Session, summary?: unknown) {
  await q.run(
    "INSERT INTO tutor_sessions (id, child_id, mode, state, started_at, ended_at, summary) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state = excluded.state, ended_at = excluded.ended_at, summary = COALESCE(excluded.summary, tutor_sessions.summary)",
    s.id, s.childId, s.mode, JSON.stringify(s), s.startedAt, s.phase === "ended" ? new Date().toISOString() : null, summary ? JSON.stringify(summary) : null,
  );
}

export async function childSettings(childId: string) {
  const r = await q.get("SELECT * FROM child_settings WHERE child_id = ?", childId);
  return {
    maxMinutes: Number(r?.max_minutes ?? 30),
    allowedStart: String(r?.allowed_start ?? "06:00"),
    allowedEnd: String(r?.allowed_end ?? "22:00"),
    weeklyGoalMinutes: Number(r?.weekly_goal_minutes ?? 90),
    aiEnabled: Number(r?.ai_enabled ?? 1) === 1,
  };
}

/** Plage horaire autorisée par les parents (heure locale Maroc). */
export async function withinAllowedHours(childId: string, now = new Date()): Promise<boolean> {
  const s = await childSettings(childId);
  const hm = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  return hm >= s.allowedStart && hm <= s.allowedEnd;
}

export async function aiSpentToday(childId: string): Promise<number> {
  const since = new Date(Date.now() - 86400000).toISOString();
  return Number((await q.get("SELECT COALESCE(SUM(cost_usd),0) AS c FROM ai_usage WHERE child_id = ? AND at >= ?", childId, since))?.c ?? 0);
}

const pickOptionsOf = (s: Session) => (s.exercise?.answer.kind === "pick" ? s.exercise.answer.options : undefined);

const QUESTION_RE = /\?|؟|^(pourquoi|comment|c'est quoi|qu'est-ce|explique|علاش|كيفاش|شنو|لماذا|كيف|ما هو|why|how|what)/i;

export interface TurnInput { childId: string; sessionId?: string; mode?: Mode; lang?: Lang; grade: number; action: Action | { type: "message"; text: string } }
export interface TurnOutput { sessionId: string; messages: TutorMessage[]; phase: Session["phase"]; exerciseKind: string | null; exerciseId?: string | null; aiUsed: boolean; alert?: string; progress?: { skillId: string; title: { fr: string; ar?: string }; mastery: number; done: number }; options?: number[] }

export async function tutorTurn(input: TurnInput, now = new Date()): Promise<TurnOutput> {
  const { childId } = input;
  const settings = await childSettings(childId);
  let session = input.sessionId ? await loadSession(childId, input.sessionId) : null;
  if (!session) {
    session = createSession({ id: newId(), childId, mode: input.mode ?? "lesson", lang: input.lang ?? "fr", grade: input.grade, maxMinutes: settings.maxMinutes, now });
  }
  if (input.lang && input.lang !== session.lang) session.lang = input.lang;
  const model = await loadModel(childId);
  let action: Action;
  const pre: TutorMessage[] = [];
  let aiUsed = false;
  let alert: string | undefined;

  if (input.action.type === "message") {
    const text = input.action.text;
    const safety = analyzeChildInput(text);
    const L = session.lang;
    if (safety.concern) {
      await q.run("INSERT INTO alerts (child_id, category, excerpt, at) VALUES (?,?,?,?)", childId, safety.concern, safety.redacted.slice(0, 200), now.toISOString());
      alert = safety.concern;
      await saveSession(session);
      return { sessionId: session.id, messages: [{ role: "child", text: safety.redacted }, { role: "tutor", text: t(SAFE_REPLIES.concern, L), kind: "info" }], phase: session.phase, exerciseKind: session.guide ? "integer" : session.exercise?.answer.kind ?? null, options: pickOptionsOf(session), aiUsed, alert };
    }
    const block = safety.pii.length ? SAFE_REPLIES.pii : safety.inappropriate ? SAFE_REPLIES.inappropriate : safety.injection ? SAFE_REPLIES.injection : null;
    if (block) {
      await saveSession(session);
      return { sessionId: session.id, messages: [{ role: "child", text: safety.redacted }, { role: "tutor", text: t(block, L), kind: "info" }], phase: session.phase, exerciseKind: session.guide ? "integer" : session.exercise?.answer.kind ?? null, options: pickOptionsOf(session), aiUsed };
    }
    const looksLikeAnswer = session.exercise && parseAnswer(text, session.exercise.answer.kind) !== null && !QUESTION_RE.test(text);
    if (!looksLikeAnswer && QUESTION_RE.test(text) && session.mode !== "placement") {
      // Question libre → LLM sous garde-fou, ou réponse déterministe.
      const allowAi = settings.aiEnabled && await aiSpentToday(childId) < DAILY_BUDGET_USD;
      const res = allowAi
        ? await answerFreeQuestion({ question: safety.redacted, lang: L, skill: session.skillId ? getSkill(session.skillId) : null, exercise: session.exercise })
        : await answerFreeQuestion({ question: safety.redacted, lang: L, skill: session.skillId ? getSkill(session.skillId) : null, exercise: null }).then((r) => ({ ...r, ai: undefined, source: "fallback" as const }));
      if (res.ai) {
        await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", childId, "free_question", res.ai.model, res.ai.inputTokens, res.ai.outputTokens, res.ai.costUsd, res.ai.latencyMs, res.source === "ai" ? "ok" : `rejected:${res.rejected}`, now.toISOString());
      }
      aiUsed = res.source === "ai";
      const msgs: TutorMessage[] = [{ role: "child", text: safety.redacted }, { role: "tutor", text: res.text, kind: "explain" }];
      if (session.exercise) msgs.push({ role: "tutor", text: t(session.exercise.prompt, L === "darija" ? "ar" : L), scene: session.exercise.scene, kind: "exercise" });
      await saveSession(session);
      return { sessionId: session.id, messages: msgs, phase: session.phase, exerciseKind: session.guide ? "integer" : session.exercise?.answer.kind ?? null, options: pickOptionsOf(session), aiUsed };
    }
    action = { type: "answer", text: safety.redacted };
  } else action = input.action;

  const r = tutorStep(session, model, action, skills, now);
  await saveModel(childId, r.model);
  let summary: unknown;
  for (const e of r.events) {
    if (e.type === "attempt") {
      const d = e.data as { skillId: string; correct: boolean; misconception?: string; hints: number };
      await q.run("INSERT INTO attempts (child_id, session_id, skill_id, correct, hints, misconception, at) VALUES (?,?,?,?,?,?,?)", childId, r.session.id, d.skillId, d.correct ? 1 : 0, d.hints, d.misconception ?? null, now.toISOString());
    }
    if (e.type === "session_summary") summary = e.data;
    if (e.type === "placement_done") {
      summary = e.data;
      const plan = buildStudyPlan(skills, r.model, r.session.grade);
      await q.run("INSERT INTO study_plans (child_id, plan, created_at) VALUES (?,?,?) ON CONFLICT(child_id) DO UPDATE SET plan = excluded.plan, created_at = excluded.created_at", childId, JSON.stringify(plan), now.toISOString());
    }
  }
  await saveSession(r.session, summary);
  const sk = r.session.skillId ? getSkill(r.session.skillId) : null;
  const progress = sk ? { skillId: sk.id, title: { fr: sk.title.fr, ar: sk.title.ar }, mastery: Math.round(100 * (r.model[sk.id]?.pKnown ?? 0)), done: r.session.attempts.filter((a) => a.correct).length } : undefined;
  // Correction guidée : la petite question attend un seul nombre (pavé simple), quel que soit l'exercice.
  const ans = r.session.guide ? ({ kind: "integer", value: 0 } as const) : r.session.exercise?.answer;
  return { sessionId: r.session.id, messages: [...pre, ...r.messages], phase: r.session.phase, exerciseKind: ans?.kind ?? null, exerciseId: r.session.exercise?.id ?? null, aiUsed, progress, options: ans?.kind === "pick" ? ans.options : undefined };
}

/** Aide aux devoirs : à partir d'opérations lues (photo) ou saisies, crée une séance guidée sur CET exercice. */
export async function startHomework(childId: string, grade: number, lang: Lang, item: HomeworkItem, now = new Date()): Promise<TurnOutput | { error: string }> {
  const g = homeworkToGenerator(item);
  if (!g) return { error: "Exercice non pris en charge pour l'instant (calculs + − × ÷ entre deux entiers)." };
  const skill = skills.find((s) => s.generator === g.generator);
  if (!skill) return { error: "Compétence correspondante absente du programme." };
  const ex = exerciseFromData(skill.id, g.generator, g.data.a, g.data.b);
  if (!ex) return { error: "Exercice incohérent : vérifie les nombres saisis." };
  const s = createSession({ id: newId(), childId, mode: "lesson", lang, grade: Math.max(grade, skill.grade), maxMinutes: (await childSettings(childId)).maxMinutes, now });
  s.skillId = skill.id; s.exercise = ex; s.practiced = [skill.id];
  await saveSession(s);
  const L = lang === "darija" ? "ar" : lang;
  return {
    sessionId: s.id,
    phase: s.phase,
    exerciseKind: ex.answer.kind,
    aiUsed: false,
    messages: [
      { role: "tutor", text: t({ fr: "On fait cet exercice ensemble. Je ne vais pas te donner la réponse, mais je t'aide à la trouver. Commence par me dire ce que tu penses.", ar: "سننجز هذا التمرين معا. لن أعطيك الجواب، لكن سأساعدك على إيجاده. ابدأ بإخباري بما تفكر فيه.", darija: "غادي نديرو هاد التمرين مع بعض. ما غاديش نعطيك الجواب، ولكن غادي نعاونك تلقاه. بدا قول ليا شنو كتفكر." }, lang), kind: "info" },
      { role: "tutor", text: t(skill.explanation, lang), kind: "explain" },
      { role: "tutor", text: t(ex.prompt, L), scene: ex.scene, kind: "exercise" },
    ],
  };
}

/* ---------- Espace parents ---------- */
export async function childReport(childId: string) {
  const model = await loadModel(childId);
  const bySkill = skills.map((s) => ({ id: s.id, title: s.title, grade: s.grade, chapter: s.chapter, level: level(model[s.id]), pKnown: model[s.id]?.pKnown ?? null, attempts: model[s.id]?.attempts ?? 0, errors: model[s.id]?.errors ?? {}, nextReview: model[s.id]?.nextReview ?? null, verification: s.verification }));
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const sessions = (await q.all("SELECT id, mode, started_at, ended_at, summary FROM tutor_sessions WHERE child_id = ? ORDER BY started_at DESC LIMIT 20", childId)).map((r) => ({ ...r, summary: r.summary ? JSON.parse(String(r.summary)) : null }));
  const minutesWeek = (await q.all("SELECT started_at, ended_at, state FROM tutor_sessions WHERE child_id = ? AND started_at >= ?", childId, since)).reduce((acc, r) => {
    const st = JSON.parse(String(r.state)) as Session;
    const last = st.attempts.at(-1)?.at ?? r.ended_at ?? r.started_at;
    return acc + Math.max(0, (new Date(String(last)).getTime() - new Date(String(r.started_at)).getTime()) / 60000);
  }, 0);
  const results = await q.get("SELECT COUNT(*) AS n, COALESCE(SUM(correct),0) AS ok FROM attempts WHERE child_id = ? AND at >= ?", childId, since);
  const prevSince = new Date(Date.now() - 14 * 86400000).toISOString();
  const prev = await q.get("SELECT COUNT(*) AS n, COALESCE(SUM(correct),0) AS ok FROM attempts WHERE child_id = ? AND at >= ? AND at < ?", childId, prevSince, since);
  const misconceptions = await q.all("SELECT misconception, COUNT(*) AS n FROM attempts WHERE child_id = ? AND misconception IS NOT NULL GROUP BY misconception ORDER BY n DESC LIMIT 5", childId);
  const alerts = await q.all("SELECT id, category, excerpt, at, acknowledged FROM alerts WHERE child_id = ? ORDER BY at DESC LIMIT 20", childId);
  const planRow = await q.get("SELECT plan FROM study_plans WHERE child_id = ?", childId);
  const recommendations = bySkill.filter((s) => s.level === "gap" || s.level === "fragile").slice(0, 3).map((s) => ({ skill: s.id, title: s.title, text: s.level === "gap" ? "Notion à reprendre : 10 minutes, 3 fois cette semaine." : "Notion fragile : une courte révision suffit." }));
  return { bySkill, sessions, minutesWeek: Math.round(minutesWeek), results: { total: Number(results?.n ?? 0), correct: Number(results?.ok ?? 0) }, previous: { total: Number(prev?.n ?? 0), correct: Number(prev?.ok ?? 0) }, misconceptions, alerts, plan: planRow ? JSON.parse(String(planRow.plan)) : null, recommendations, settings: await childSettings(childId), aiAvailable: isAiEnabled() };
}

export async function exportFamily(parentId: string) {
  const parent = await q.get("SELECT id, email, created_at, consent_at, consent_version, plan FROM parents WHERE id = ?", parentId);
  const children = await Promise.all((await q.all("SELECT * FROM children WHERE parent_id = ?", parentId)).map(async (c) => {
    const id = String(c.id);
    return {
      ...c,
      settings: await childSettings(id),
      skills: await loadModel(id),
      attempts: await q.all("SELECT * FROM attempts WHERE child_id = ?", id),
      sessions: await q.all("SELECT id, mode, started_at, ended_at, summary FROM tutor_sessions WHERE child_id = ?", id),
      alerts: await q.all("SELECT * FROM alerts WHERE child_id = ?", id),
      aiUsage: await q.all("SELECT task, model, input_tokens, output_tokens, cost_usd, at FROM ai_usage WHERE child_id = ?", id),
    };
  }));
  return { exportedAt: new Date().toISOString(), parent, children };
}

export async function deleteFamily(parentId: string) {
  await q.run("DELETE FROM parents WHERE id = ?", parentId); // cascade sur toutes les tables
}
