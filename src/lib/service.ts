/**
 * Couche service : orchestre sécurité → moteur pédagogique → IA (optionnelle) → persistance.
 * Utilisée par les routes API et testée directement.
 */
import { MA_PRIMARY, getSkill } from "@/curriculum/ma/program";
import type { Lang } from "@/curriculum/types";
import { createSession, tutorStep, t, DONT_KNOW, stockReaction, type Action, type Mode, type Session, type TutorMessage } from "@/engine/tutor";
import { exerciseFromData, parseAnswer, answersEqual, diagnoseError, type Answer } from "@/engine/exercises";
import { extractSpokenAnswer } from "@/engine/spoken";
import { level, type Model, type SkillState } from "@/engine/learner";
import { buildStudyPlan } from "@/engine/placement";
import { analyzeChildInput, SAFE_REPLIES } from "@/lib/safety/filter";
import { answerFreeQuestion, converseWithChild, reactToAnswer, homeworkToGenerator, type HomeworkItem } from "@/lib/ai/tutorAi";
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

export interface TurnInput { childId: string; sessionId?: string; mode?: Mode; lang?: Lang; grade: number; action: Action | { type: "message"; text: string; voice?: boolean } }

/** Réponse reconnue → texte canonique compris par le moteur. */
export function answerToText(a: Answer): string {
  switch (a.kind) {
    case "qr": return `${a.quotient} reste ${a.remainder}`;
    case "fraction": return `${a.num}/${a.den}`;
    case "decimal": return String(a.value).replace(".", ",");
    default: return String(a.value);
  }
}
/** Garde les derniers échanges de la séance (contexte pour l'IA). */
function remember(s: Session, child: string | null, msgs: TutorMessage[]) {
  const d = s.dialog ?? [];
  if (child) d.push({ role: "child", text: child.slice(0, 300) });
  for (const m of msgs) if (m.role === "tutor" && m.text) d.push({ role: "tutor", text: m.text.slice(0, 300) });
  s.dialog = d.slice(-24);
}
const NOT_UNDERSTOOD = { fr: "Je n'ai pas bien compris. Dis-moi seulement ta réponse, par exemple « vingt-trois », ou demande un indice.", ar: "لم أفهم جيدا. قل لي جوابك فقط، مثلا « ثلاثة وعشرون »، أو اطلب تلميحا.", darija: "ما فهمتكش مزيان. قول ليا غير الجواب ديالك، بحال « تلاتة وعشرين »، ولا طلب تلميح." };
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
  let action: Action | null = null;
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
    const ex = session.exercise;
    const expected = session.guide ? "integer" : ex?.answer.kind;
    const isQuestion = QUESTION_RE.test(text);
    // Réponse dite ou écrite dans une phrase (« je crois que c'est vingt-trois »).
    const spoken = ex && expected && session.phase === "running" && !isQuestion ? extractSpokenAnswer(safety.redacted, expected, Object.values(ex.data)) : null;
    const looksLikeAnswer = !!spoken || (!!ex && parseAnswer(text, ex.answer.kind) !== null && !isQuestion);
    // Phrase libre pendant un exercice : l'IA lit toute la discussion, reconnaît une réponse ou ramène l'enfant vers elle.
    if (!looksLikeAnswer && ex && session.phase === "running" && !DONT_KNOW.test(text)) {
      const allowAi = settings.aiEnabled && await aiSpentToday(childId) < DAILY_BUDGET_USD;
      const guideQuestion = session.guide && ex.guide ? t(ex.guide[session.guide.step]?.ask ?? ex.prompt, L === "darija" ? "ar" : L) : null;
      const conv = allowAi ? await converseWithChild({ text: safety.redacted, lang: L, history: session.dialog ?? [], exercise: ex, skill: session.skillId ? getSkill(session.skillId) : null, guideQuestion }) : null;
      if (conv?.ai) await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", childId, "converse", conv.ai.model, conv.ai.inputTokens, conv.ai.outputTokens, conv.ai.costUsd, conv.ai.latencyMs, conv.source === "ai" ? `ok:${conv.intent}` : `rejected:${conv.rejected}`, now.toISOString());
      const understood = conv?.intent === "answer" && conv.answer && expected ? extractSpokenAnswer(conv.answer, expected, []) : null;
      if (understood) {
        action = { type: "answer", text: answerToText(understood) };
        aiUsed = true;
      } else if (conv?.reply && session.mode !== "placement") {
        const msgs: TutorMessage[] = [{ role: "child", text: safety.redacted }, { role: "tutor", text: conv.reply, kind: "hint" }];
        remember(session, safety.redacted, msgs.slice(1));
        await saveSession(session);
        return { sessionId: session.id, messages: msgs, phase: session.phase, exerciseKind: session.guide ? "integer" : ex.answer.kind, options: pickOptionsOf(session), aiUsed: true };
      } else if (!isQuestion || session.mode === "placement") {
        // Sans IA (ou réponse rejetée) : on ramène vers la réponse par l'indice suivant du moteur.
        const r0 = session.mode === "placement" ? null : tutorStep(session, model, { type: "hint" }, skills, now);
        const msgs: TutorMessage[] = [{ role: "child", text: safety.redacted }, { role: "tutor", text: t(NOT_UNDERSTOOD, L), kind: "info" }, ...(r0?.messages ?? [])];
        const s2 = r0?.session ?? session;
        remember(s2, safety.redacted, msgs.slice(1));
        await saveSession(s2);
        return { sessionId: s2.id, messages: msgs, phase: s2.phase, exerciseKind: s2.guide ? "integer" : s2.exercise?.answer.kind ?? null, options: pickOptionsOf(s2), aiUsed: false };
      }
    }
    if (!looksLikeAnswer && !action && isQuestion && session.mode !== "placement") {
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
      remember(session, safety.redacted, msgs.slice(1));
      await saveSession(session);
      return { sessionId: session.id, messages: msgs, phase: session.phase, exerciseKind: session.guide ? "integer" : session.exercise?.answer.kind ?? null, options: pickOptionsOf(session), aiUsed };
    }
    action ??= { type: "answer", text: spoken ? answerToText(spoken) : safety.redacted };
  } else action = input.action;

  const r = tutorStep(session, model, action, skills, now);
  // « Explique autrement » : une nouvelle explication écrite par l'IA, ancrée sur la leçon vérifiée.
  if (action.type === "explain_again" && session.mode !== "placement" && settings.aiEnabled && r.session.skillId && await aiSpentToday(childId) < DAILY_BUDGET_USD) {
    const i = r.messages.findIndex((m) => m.kind === "explain");
    if (i >= 0) {
      const L = session.lang;
      const ask = { fr: "Je n'ai pas compris. Explique-moi cette notion autrement, avec un nouvel exemple concret de la vie de tous les jours au Maroc, puis pose-moi une petite question pour démarrer l'exercice.", ar: "لم أفهم. اشرح لي هذا الدرس بطريقة أخرى بمثال جديد من الحياة اليومية في المغرب، ثم اطرح علي سؤالا صغيرا لأبدأ التمرين.", darija: "ما فهمتش. شرح ليا هاد الدرس بطريقة أخرى بمثال جديد من الحياة ديال كل نهار فالمغرب، ومن بعد سولني سؤال صغير باش نبدا التمرين." };
      const res = await answerFreeQuestion({ question: t(ask, L), lang: L, skill: getSkill(r.session.skillId), exercise: r.session.exercise });
      if (res.ai) await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", childId, "explain_again", res.ai.model, res.ai.inputTokens, res.ai.outputTokens, res.ai.costUsd, res.ai.latencyMs, res.source === "ai" ? "ok" : `rejected:${res.rejected}`, now.toISOString());
      if (res.source === "ai") { r.messages[i] = { ...r.messages[i], text: res.text }; aiUsed = true; }
    }
  }
  // Réaction du professeur écrite par l'IA (à partir du verdict du moteur), à la place des phrases toutes faites.
  if (action.type === "answer" && session.exercise && !DONT_KNOW.test(action.text) && settings.aiEnabled) {
    const stock = r.messages.map((m, i) => (m.role === "tutor" && stockReaction(m.text) ? i : -1)).filter((i) => i >= 0);
    if (stock.length && await aiSpentToday(childId) < DAILY_BUDGET_USD) {
      const ex0 = session.exercise, g0 = session.guide && ex0.guide ? ex0.guide[session.guide.step] : null;
      const given = parseAnswer(action.text, g0 ? "integer" : ex0.answer.kind);
      const correct = !!given && (g0 ? (given.kind === "integer" && given.value === g0.answer) || answersEqual(parseAnswer(action.text, ex0.answer.kind) ?? given, ex0.answer) : answersEqual(given, ex0.answer));
      const L = session.lang, LL = L === "darija" ? "ar" : L;
      const mis = !correct && given && !g0 ? diagnoseError(ex0, given) : null;
      const next = r.messages.filter((m, i) => m.role === "tutor" && i > stock[0] && !stock.includes(i)).slice(0, 3).map((m) => m.text);
      const res = await reactToAnswer({ lang: L, history: session.dialog ?? [], exercise: ex0, childText: action.text, correct, misconception: mis ? t(mis.label, LL) : null, next, guideQuestion: g0 ? t(g0.ask, LL) : null, streak: r.session.correctInARow, neutral: session.mode === "placement" });
      if (res.ai) await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", childId, "react", res.ai.model, res.ai.inputTokens, res.ai.outputTokens, res.ai.costUsd, res.ai.latencyMs, res.text ? "ok" : `rejected:${res.rejected}`, now.toISOString());
      if (res.text) {
        const first = r.messages[stock[0]];
        const tail = session.mode === "placement" ? ` ${t({ fr: "Question suivante :", ar: "السؤال التالي:", darija: "السؤال اللي من بعد:" }, L)}` : "";
        r.messages = r.messages.map((m, i) => (i === stock[0] ? { ...first, text: res.text! + tail } : m)).filter((_, i) => !stock.slice(1).includes(i));
        aiUsed = true;
      }
    }
  }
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
  remember(r.session, input.action.type === "message" ? input.action.text : null, r.messages);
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
