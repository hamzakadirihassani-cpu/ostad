/** Essai : l'enfant choisit son année (formulaire HTML classique, fonctionne avant le chargement du JavaScript). */
import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { requireChild, absUrl } from "@/lib/http";

async function handle(req: Request) {
  const f = await req.formData().catch(() => null);
  const childId = String(f?.get("childId") ?? "");
  const grade = Number(f?.get("grade"));
  const auth = await requireChild(childId);
  if ("error" in auth) return NextResponse.redirect(absUrl(req, "/"), 303);
  if (grade >= 1 && grade <= 6) await q.run("UPDATE children SET grade = ? WHERE id = ?", grade, auth.child.id);
  return NextResponse.redirect(absUrl(req, `/classe/${auth.child.id}`), 303);
}

/** Erreur serveur (ex. base indisponible) : on revient sur une page lisible, jamais une réponse vide (téléchargée sur téléphone). */
export async function POST(req: Request) {
  try { return await handle(req); } catch (e) {
    console.error("formulaire", (e as Error).message);
    return NextResponse.redirect(absUrl(req, "/?error=indisponible"), 303);
  }
}
