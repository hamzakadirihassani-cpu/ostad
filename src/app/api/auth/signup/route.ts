import { createParent, startAuthSession } from "@/lib/auth";
import { fail, json, rateLimit } from "@/lib/http";

export async function POST(req: Request) {
  if (!rateLimit(`signup:${req.headers.get("x-forwarded-for") ?? "local"}`, 10, 3600_000)) return fail("Trop de tentatives", 429);
  const body = await req.json().catch(() => ({}));
  if (body.consent !== true || body.isParent !== true) return fail("Le consentement parental et la confirmation d'être le parent ou tuteur légal sont obligatoires.");
  const r = await createParent(String(body.email ?? ""), String(body.password ?? ""));
  if ("error" in r) return fail(r.error);
  await startAuthSession(r.id);
  return json({ ok: true });
}
