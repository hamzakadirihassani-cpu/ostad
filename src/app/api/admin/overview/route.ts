/** Vue d'administration (jeton OSTAD_ADMIN_TOKEN). Accès strictement séparé des comptes famille. */
import crypto from "node:crypto";
import { q } from "@/lib/db";
import { fail, json, rateLimit } from "@/lib/http";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { GENERATOR_IDS } from "@/engine/exercises";
import { activeProvider } from "@/lib/ai/client";
import { modelFor } from "@/lib/ai/models";
import { ttsEnabled, TTS_MODEL, VOICES } from "@/lib/ai/tts";

const safeEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export async function GET(req: Request) {
  const token = process.env.OSTAD_ADMIN_TOKEN;
  if (!token) return fail("Administration désactivée : définissez OSTAD_ADMIN_TOKEN dans les variables d'environnement.", 503);
  if (!rateLimit(`admin:${req.headers.get("x-forwarded-for") ?? "local"}`, 30, 60_000)) return fail("Trop de tentatives", 429);
  const auth = req.headers.get("authorization") ?? "";
  if (!safeEq(auth, `Bearer ${token}`)) return fail("Jeton administrateur invalide", 403);
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const n = async (sql: string, ...p: (string | number)[]) => Number((await q.get(sql, ...p))?.n ?? 0);
  const provider = activeProvider();
  return json({
    users: { families: await n("SELECT COUNT(*) AS n FROM parents WHERE plan <> 'demo'"), demos: await n("SELECT COUNT(*) AS n FROM parents WHERE plan = 'demo'"), children: await n("SELECT COUNT(*) AS n FROM children"), newFamilies7d: await n("SELECT COUNT(*) AS n FROM parents WHERE created_at >= ? AND plan <> 'demo'", week) },
    sessions: { total: await n("SELECT COUNT(*) AS n FROM tutor_sessions"), last7d: await n("SELECT COUNT(*) AS n FROM tutor_sessions WHERE started_at >= ?", week), attempts7d: await n("SELECT COUNT(*) AS n FROM attempts WHERE at >= ?", week), success7d: await n("SELECT COALESCE(SUM(correct),0) AS n FROM attempts WHERE at >= ?", week) },
    plans: await q.all("SELECT plan, COUNT(*) AS n FROM parents GROUP BY plan"),
    costs: {
      totals: await q.get("SELECT COUNT(*) AS calls, COALESCE(SUM(cost_usd),0) AS usd, COALESCE(SUM(input_tokens),0) AS input_tokens, COALESCE(SUM(output_tokens),0) AS output_tokens FROM ai_usage"),
      byTask: await q.all("SELECT task, model, COUNT(*) AS calls, COALESCE(SUM(cost_usd),0) AS usd, ROUND(AVG(latency_ms)) AS avg_ms FROM ai_usage GROUP BY task, model ORDER BY calls DESC"),
      errors: await q.all("SELECT task, outcome, COUNT(*) AS n FROM ai_usage WHERE outcome <> 'ok' GROUP BY task, outcome ORDER BY n DESC LIMIT 20"),
    },
    alerts: await n("SELECT COUNT(*) AS n FROM alerts WHERE acknowledged = 0"),
    programme: MA_PRIMARY.skills.map((s) => ({ id: s.id, grade: s.grade, chapter: s.chapter, title: s.title.fr, titleAr: s.title.ar ?? s.title.fr, verification: s.verification, generator: s.generator, prerequisites: s.prerequisites.length })),
    sources: MA_PRIMARY.sources.map((s) => ({ id: s.id, title: s.title, publisher: s.publisher, url: s.url ?? null })),
    generators: GENERATOR_IDS,
    teachers: { provider, chatModel: provider ? modelFor("free_question", provider) : null, visionModel: provider ? modelFor("homework_vision", provider) : null, voice: ttsEnabled() ? { model: TTS_MODEL, voices: VOICES } : null },
  });
}
