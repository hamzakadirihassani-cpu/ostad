import { fail, json, rateLimit, requireChild } from "@/lib/http";
import { startHomework, aiSpentToday, childSettings } from "@/lib/service";
import { isAiEnabled } from "@/lib/ai/client";
import { readHomeworkPhoto, type HomeworkItem } from "@/lib/ai/tutorAi";
import { DAILY_BUDGET_USD } from "@/lib/ai/models";
import { q } from "@/lib/db";
import type { Lang } from "@/curriculum/types";

/** POST multipart (photo) → lecture IA ; POST JSON {operation,a,b} → saisie manuelle. */
export async function POST(req: Request) {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const auth = await requireChild(String(form.get("childId") ?? ""));
    if ("error" in auth) return auth.error;
    if (!isAiEnabled()) return fail("La lecture de photo nécessite une clé IA (ANTHROPIC_API_KEY). Saisis l'exercice à la main.", 503);
    if (!(await childSettings(auth.child.id)).aiEnabled) return fail("L'IA est désactivée par tes parents. Saisis l'exercice à la main.", 403);
    if (await aiSpentToday(auth.child.id) >= DAILY_BUDGET_USD) return fail("Quota IA du jour atteint. Saisis l'exercice à la main.", 429);
    if (!rateLimit(`hw:${auth.child.id}`, 10, 3600_000)) return fail("Trop de photos pour aujourd'hui", 429);
    const file = form.get("photo");
    if (!(file instanceof File)) return fail("Photo manquante");
    if (file.size > 4_000_000) return fail("Photo trop lourde (4 Mo max)");
    const type = file.type as "image/jpeg" | "image/png" | "image/webp";
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return fail("Format accepté : JPEG, PNG, WebP");
    const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const r = await readHomeworkPhoto(b64, type);
    await q.run("INSERT INTO ai_usage (child_id, task, model, input_tokens, output_tokens, cost_usd, latency_ms, outcome, at) VALUES (?,?,?,?,?,?,?,?,?)", auth.child.id, "homework_vision", r.ai.model, r.ai.inputTokens, r.ai.outputTokens, r.ai.costUsd, r.ai.latencyMs, r.readable ? "ok" : "unreadable", new Date().toISOString());
    // La photo n'est pas conservée (collecte minimale).
    return json({ readable: r.readable, items: r.items });
  }
  const b = await req.json().catch(() => ({}));
  const auth = await requireChild(b.childId);
  if ("error" in auth) return auth.error;
  const item: HomeworkItem = { text: String(b.text ?? ""), operation: b.operation, a: Number(b.a), b: Number(b.b) };
  const out = await startHomework(auth.child.id, auth.child.grade, (b.lang ?? auth.child.lang) as Lang, item);
  if ("error" in out) return fail(out.error);
  return json(out);
}
