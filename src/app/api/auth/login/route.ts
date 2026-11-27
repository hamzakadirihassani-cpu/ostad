import { login, startAuthSession } from "@/lib/auth";
import { fail, json, rateLimit } from "@/lib/http";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "");
  if (!rateLimit(`login:${email}`, 8, 900_000)) return fail("Trop de tentatives, réessayez dans 15 minutes", 429);
  const id = await login(email, String(body.password ?? ""));
  if (!id) return fail("Identifiants incorrects", 401);
  await startAuthSession(id);
  return json({ ok: true });
}
