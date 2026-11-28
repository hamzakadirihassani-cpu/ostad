import { fail, json, rateLimit, requireChild } from "@/lib/http";
import { childSettings, tutorTurn, withinAllowedHours } from "@/lib/service";
import type { Lang } from "@/curriculum/types";

const ACTIONS = ["start", "hint", "explain_again", "end", "message"];

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const auth = await requireChild(b.childId);
  if ("error" in auth) return auth.error;
  if (!rateLimit(`tutor:${auth.child.id}`, 40, 60_000)) return fail("Doucement 🙂 Prends le temps de réfléchir.", 429);
  if (!ACTIONS.includes(b.action?.type)) return fail("Action inconnue");
  if (b.action.type === "start" && !await withinAllowedHours(auth.child.id)) {
    const s = await childSettings(auth.child.id);
    return fail(`Ce n'est pas l'heure prévue par tes parents pour travailler (de ${s.allowedStart} à ${s.allowedEnd}). Demande-leur de changer l'horaire dans l'espace parents.`, 403);
  }
  const lang = (["fr", "ar", "darija"].includes(b.lang) ? b.lang : auth.child.lang) as Lang;
  const action = b.action.type === "message" ? { type: "message" as const, text: String(b.action.text ?? "").slice(0, 500) }
    : b.action.type === "start" && typeof b.action.skillId === "string" ? { type: "start" as const, skillId: b.action.skillId.slice(0, 80) }
    : { type: b.action.type };
  const out = await tutorTurn({ childId: auth.child.id, sessionId: b.sessionId, mode: ["lesson", "placement", "review"].includes(b.mode) ? b.mode : "lesson", lang, grade: auth.child.grade, action });
  return json(out);
}
