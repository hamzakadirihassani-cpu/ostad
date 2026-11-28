import { newId } from "@/lib/auth";
import { q } from "@/lib/db";
import { fail, json, requireParent } from "@/lib/http";

export async function GET() {
  const parentId = await requireParent();
  if (!parentId) return fail("Non connecté", 401);
  return json({ children: await q.all("SELECT id, display_name, grade, lang FROM children WHERE parent_id = ? ORDER BY created_at", parentId) });
}

export async function POST(req: Request) {
  const parentId = await requireParent();
  if (!parentId) return fail("Non connecté", 401);
  const b = await req.json().catch(() => ({}));
  const name = String(b.displayName ?? "").trim().slice(0, 30);
  const grade = Number(b.grade);
  const lang = ["fr", "ar", "darija"].includes(b.lang) ? b.lang : "fr";
  if (!name) return fail("Prénom ou surnom requis");
  if (!(grade >= 1 && grade <= 6)) return fail("Année invalide");
  if (Number((await q.get("SELECT COUNT(*) AS n FROM children WHERE parent_id = ?", parentId))?.n) >= 6) return fail("6 enfants maximum par famille");
  const id = newId();
  await q.run("INSERT INTO children (id, parent_id, display_name, grade, lang, created_at) VALUES (?,?,?,?,?,?)", id, parentId, name, grade, lang, new Date().toISOString());
  await q.run("INSERT INTO child_settings (child_id, allowed_start, allowed_end) VALUES (?, '06:00', '22:00')", id);
  return json({ id });
}
