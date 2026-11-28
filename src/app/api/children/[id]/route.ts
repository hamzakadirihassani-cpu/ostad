import { q } from "@/lib/db";
import { json, requireChild } from "@/lib/http";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireChild(id);
  if ("error" in auth) return auth.error;
  const b = await req.json().catch(() => ({}));
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
  const maxMinutes = Math.min(90, Math.max(5, Number(b.maxMinutes ?? 30)));
  const start = hm.test(b.allowedStart) ? b.allowedStart : "06:00";
  const end = hm.test(b.allowedEnd) ? b.allowedEnd : "22:00";
  const goal = Math.min(600, Math.max(0, Number(b.weeklyGoalMinutes ?? 90)));
  const ai = b.aiEnabled === false ? 0 : 1;
  await q.run("INSERT INTO child_settings (child_id, max_minutes, allowed_start, allowed_end, weekly_goal_minutes, ai_enabled) VALUES (?,?,?,?,?,?) ON CONFLICT(child_id) DO UPDATE SET max_minutes=excluded.max_minutes, allowed_start=excluded.allowed_start, allowed_end=excluded.allowed_end, weekly_goal_minutes=excluded.weekly_goal_minutes, ai_enabled=excluded.ai_enabled", id, maxMinutes, start, end, goal, ai);
  if (b.grade && Number(b.grade) >= 1 && Number(b.grade) <= 6) await q.run("UPDATE children SET grade = ? WHERE id = ?", Number(b.grade), id);
  if (["fr", "ar", "darija"].includes(b.lang)) await q.run("UPDATE children SET lang = ? WHERE id = ?", b.lang, id);
  return json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireChild(id);
  if ("error" in auth) return auth.error;
  await q.run("DELETE FROM children WHERE id = ?", id);
  return json({ ok: true });
}
