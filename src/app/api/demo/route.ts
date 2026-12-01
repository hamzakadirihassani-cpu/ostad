/** Essai sans inscription : crée un compte de démonstration jetable et ouvre la classe. */
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createParent, newId, startAuthSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { rateLimit, absUrl } from "@/lib/http";

async function handle(req: Request) {
  if (!rateLimit(`demo:${req.headers.get("x-forwarded-for") ?? "local"}`, 20, 3600_000)) return NextResponse.redirect(absUrl(req, "/?error=Trop%20d%27essais"), 303);
  const f = await req.formData().catch(() => null);
  const chosen = Number(f?.get("grade"));
  const grade = chosen >= 1 && chosen <= 6 ? chosen : 3; // valeur provisoire : l'enfant choisit son année avant le 1er exercice
  const r = await createParent(`demo-${crypto.randomBytes(6).toString("hex")}@demo.ostad.local`, crypto.randomBytes(18).toString("base64url"));
  if ("error" in r) return NextResponse.redirect(absUrl(req, "/"), 303);
  await q.run("UPDATE parents SET plan = 'demo', consent_version = 'demo' WHERE id = ?", r.id);
  const childId = newId();
  await q.run("INSERT INTO children (id, parent_id, display_name, grade, lang, created_at) VALUES (?,?,?,?,?,?)", childId, r.id, "Invité", grade, "fr", new Date().toISOString());
  await q.run("INSERT INTO child_settings (child_id, allowed_start, allowed_end) VALUES (?, '00:00', '23:59')", childId);
  await startAuthSession(r.id);
  return NextResponse.redirect(absUrl(req, chosen >= 1 && chosen <= 6 ? `/classe/${childId}` : `/classe/${childId}?annee=choisir`), 303);
}

/** Erreur serveur (ex. base indisponible) : on revient sur une page lisible, jamais une réponse vide (téléchargée sur téléphone). */
export async function POST(req: Request) {
  try { return await handle(req); } catch (e) {
    console.error("formulaire", (e as Error).message);
    return NextResponse.redirect(absUrl(req, "/?error=indisponible"), 303);
  }
}
