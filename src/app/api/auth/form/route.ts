/** Inscription / connexion par formulaire HTML classique : fonctionne même si JavaScript ne démarre pas. */
import { NextResponse } from "next/server";
import { createParent, login, startAuthSession } from "@/lib/auth";
import { rateLimit, absUrl } from "@/lib/http";

async function handle(req: Request) {
  const f = await req.formData();
  const mode = f.get("mode") === "login" ? "login" : "signup";
  const email = String(f.get("email") ?? ""), password = String(f.get("password") ?? "");
  const back = (error: string) => NextResponse.redirect(absUrl(req, `/connexion?mode=${mode}&error=${encodeURIComponent(error)}`), 303);
  if (!rateLimit(`form:${mode}:${email}`, 8, 900_000)) return back("Trop de tentatives, réessayez dans 15 minutes");
  let id: string | null;
  if (mode === "signup") {
    if (f.get("consent") !== "on" || f.get("isParent") !== "on") return back("Cochez les deux cases (parent/tuteur légal et consentement).");
    const r = await createParent(email, password);
    if ("error" in r) return back(r.error);
    id = r.id;
  } else {
    id = await login(email, password);
    if (!id) return back("Identifiants incorrects");
  }
  await startAuthSession(id);
  return NextResponse.redirect(absUrl(req, "/famille"), 303);
}

/** Erreur serveur : retour au formulaire avec un message, jamais une réponse vide (téléchargée sur téléphone). */
export async function POST(req: Request) {
  try { return await handle(req); } catch (e) {
    console.error("formulaire", (e as Error).message);
    return NextResponse.redirect(absUrl(req, `/connexion?error=${encodeURIComponent("Service momentanément indisponible, réessayez dans un instant.")}`), 303);
  }
}
