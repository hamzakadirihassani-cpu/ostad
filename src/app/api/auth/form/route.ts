/** Inscription / connexion par formulaire HTML classique : fonctionne même si JavaScript ne démarre pas. */
import { NextResponse } from "next/server";
import { createParent, login, startAuthSession } from "@/lib/auth";
import { rateLimit } from "@/lib/http";

export async function POST(req: Request) {
  const f = await req.formData();
  const mode = f.get("mode") === "login" ? "login" : "signup";
  const email = String(f.get("email") ?? ""), password = String(f.get("password") ?? "");
  const back = (error: string) => NextResponse.redirect(new URL(`/connexion?mode=${mode}&error=${encodeURIComponent(error)}`, req.url), 303);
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
  return NextResponse.redirect(new URL("/famille", req.url), 303);
}
