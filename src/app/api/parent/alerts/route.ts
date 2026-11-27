import { q } from "@/lib/db";
import { json, requireChild } from "@/lib/http";
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const auth = await requireChild(b.childId);
  if ("error" in auth) return auth.error;
  await q.run("UPDATE alerts SET acknowledged = 1 WHERE id = ? AND child_id = ?", Number(b.alertId), auth.child.id);
  return json({ ok: true });
}
