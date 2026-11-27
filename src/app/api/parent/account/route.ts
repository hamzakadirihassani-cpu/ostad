import { endAuthSession, login } from "@/lib/auth";
import { q } from "@/lib/db";
import { fail, json, requireParent } from "@/lib/http";
import { deleteFamily } from "@/lib/service";
/** Suppression définitive du compte et de toutes les données, après ré-authentification. */
export async function DELETE(req: Request) {
  const id = await requireParent();
  if (!id) return fail("Non connecté", 401);
  const b = await req.json().catch(() => ({}));
  const email = String((await q.get("SELECT email FROM parents WHERE id = ?", id))?.email ?? "");
  if (await login(email, String(b.password ?? "")) !== id) return fail("Mot de passe incorrect", 401);
  await deleteFamily(id);
  await endAuthSession();
  return json({ ok: true });
}
