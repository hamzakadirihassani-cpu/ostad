/** Essai : l'enfant choisit son année (formulaire HTML classique, fonctionne avant le chargement du JavaScript). */
import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { requireChild } from "@/lib/http";

export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  const childId = String(f?.get("childId") ?? "");
  const grade = Number(f?.get("grade"));
  const auth = await requireChild(childId);
  if ("error" in auth) return NextResponse.redirect(new URL("/", req.url), 303);
  if (grade >= 1 && grade <= 6) await q.run("UPDATE children SET grade = ? WHERE id = ?", grade, auth.child.id);
  return NextResponse.redirect(new URL(`/classe/${auth.child.id}`, req.url), 303);
}
