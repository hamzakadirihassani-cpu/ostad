/** Essai : l'enfant choisit son année (formulaire HTML classique, fonctionne avant le chargement du JavaScript). */
import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { requireChild, absUrl } from "@/lib/http";

export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  const childId = String(f?.get("childId") ?? "");
  const grade = Number(f?.get("grade"));
  const auth = await requireChild(childId);
  if ("error" in auth) return NextResponse.redirect(absUrl(req, "/"), 303);
  if (grade >= 1 && grade <= 6) await q.run("UPDATE children SET grade = ? WHERE id = ?", grade, auth.child.id);
  return NextResponse.redirect(absUrl(req, `/classe/${auth.child.id}`), 303);
}
