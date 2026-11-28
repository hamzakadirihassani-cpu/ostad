/** Diagnostic d'exploitation : base de données, IA, voix. Ne révèle aucun secret (seulement la présence des variables). */
import { databaseUrl, q } from "@/lib/db";
import { isAiEnabled } from "@/lib/ai/client";
import { ttsEnabled } from "@/lib/ai/tts";

export const dynamic = "force-dynamic";

const within = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${what} : délai dépassé (${ms} ms)`)), ms))]);

export async function GET(req: Request) {
  const url = databaseUrl();
  const env = ["NETLIFY", "NETLIFY_BLOBS_CONTEXT", "AWS_LAMBDA_FUNCTION_NAME", "SITE_ID", "DEPLOY_ID", "CONTEXT", "NETLIFY_PURGE_API_TOKEN"].filter((k) => process.env[k] !== undefined);
  const steps: Record<string, unknown> = {};
  if (new URL(req.url).searchParams.has("blobs")) {
    try {
      const t0 = Date.now();
      const { getStore } = await import("@netlify/blobs");
      const store = getStore({ name: "ostad-db", consistency: "strong" });
      steps.store = "ok";
      steps.meta = await within(store.getMetadata("db"), 6000, "getMetadata");
      steps.metaMs = Date.now() - t0;
      const t1 = Date.now();
      const gm = await within(store.getWithMetadata("db", { type: "arrayBuffer" }), 6000, "getWithMetadata");
      steps.getWithMetadata = gm ? { bytes: gm.data.byteLength, etag: Boolean(gm.etag) } : null;
      steps.getMs = Date.now() - t1;
      const t2 = Date.now();
      const { DatabaseSync } = await within(import("node:sqlite"), 6000, "import node:sqlite");
      const os = await import("node:os");
      const tdb = new DatabaseSync(`${os.tmpdir()}/health-${Date.now()}.sqlite`);
      tdb.exec("PRAGMA journal_mode = DELETE; CREATE TABLE t (x INTEGER)");
      steps.sqlite = tdb.prepare("SELECT 1 AS ok").get();
      tdb.close();
      steps.sqliteMs = Date.now() - t2;
    } catch (e) { steps.blobsError = String((e as Error).message).slice(0, 300); }
  }
  let db: { ok: boolean; engine: string; error?: string; ms?: number };
  const t0 = Date.now();
  try {
    await within(q.get("SELECT 1 AS ok"), 8000, "base");
    db = { ok: true, engine: url ? "postgresql" : "sqlite", ms: Date.now() - t0 };
  } catch (e) {
    db = { ok: false, engine: url ? "postgresql" : "sqlite/blobs", error: String((e as Error).message).slice(0, 300), ms: Date.now() - t0 };
  }
  return Response.json({ db, steps, env, ai: isAiEnabled(), voice: ttsEnabled(), node: process.version }, { status: db.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
