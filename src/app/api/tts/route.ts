import { fail, json, rateLimit, requireChild } from "@/lib/http";
import { synthesize, synthesizeStream, ttsAvailable, ttsEnabled, VOICES } from "@/lib/ai/tts";
import { childSettings } from "@/lib/service";
import { q } from "@/lib/db";

/** GET : la voix neuronale est-elle disponible maintenant (quota du jour restant) ? */
export async function GET() {
  return json({ enabled: await ttsAvailable() });
}

/** POST {childId, text, teacher} → audio/wav. Lit uniquement des textes du tuteur (déjà validés). */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const auth = await requireChild(b.childId);
  if ("error" in auth) return auth.error;
  if (!ttsEnabled() || !(await childSettings(auth.child.id)).aiEnabled) return fail("Voix neuronale indisponible", 503);
  if (!rateLimit(`tts:${auth.child.id}`, 90, 60_000)) return fail("Trop de demandes", 429);
  const text = String(b.text ?? "").slice(0, 500);
  const teacher = (b.teacher in VOICES ? b.teacher : "salma") as keyof typeof VOICES;
  if (!text.trim()) return fail("Texte vide");
  if (b.stream === true) {
    // Lecture en continu : le professeur commence à parler dès le 1er morceau (~1 s).
    try {
      const r = await synthesizeStream(text, teacher);
      if ("wav" in r) return new Response(new Uint8Array(r.wav), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=86400", "X-Tts-Cached": "true" } });
      await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", auth.child.id, "tts_stream", r.model, 0, 0, 0, 0, "ok", new Date().toISOString());
      return new Response(r.stream, { headers: { "Content-Type": "audio/L16; rate=24000; channels=1", "Cache-Control": "no-store", "X-Tts-Cached": "false" } });
    } catch (e) {
      return fail(`Voix indisponible : ${(e as Error).message}`, 502);
    }
  }
  try {
    const r = await synthesize(text, teacher);
    if (!r.cached) await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", auth.child.id, "tts", r.model, r.inputTokens, r.outputTokens, 0, r.ms, "ok", new Date().toISOString());
    return new Response(new Uint8Array(r.wav), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=86400", "X-Tts-Cached": String(r.cached) } });
  } catch (e) {
    return fail(`Voix indisponible : ${(e as Error).message}`, 502);
  }
}
