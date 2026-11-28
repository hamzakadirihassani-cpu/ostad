/** Diagnostic d'exploitation : base de données, IA, voix. Ne révèle aucun secret. */
import { databaseUrl, q } from "@/lib/db";
import { isAiEnabled } from "@/lib/ai/client";
import { ttsEnabled } from "@/lib/ai/tts";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = databaseUrl();
  let db: { ok: boolean; engine: string; error?: string };
  try {
    await q.get("SELECT 1 AS ok");
    db = { ok: true, engine: url ? "postgresql" : "sqlite" };
  } catch (e) {
    db = { ok: false, engine: url ? "postgresql" : "aucune", error: String((e as Error).message).slice(0, 200) };
  }
  return Response.json({ db, ai: isAiEnabled(), voice: ttsEnabled(), node: process.version }, { status: db.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
