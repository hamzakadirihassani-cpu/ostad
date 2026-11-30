"use client";
import { useEffect, useState } from "react";
import type { UiLang } from "@/lib/i18n";
import { tr, trError } from "@/lib/i18n";

/**
 * Formulaire parent. Envoi HTML natif (POST /api/auth/form) : fonctionne même si
 * JavaScript ne démarre pas. JavaScript ne sert qu'à changer d'onglet et afficher l'erreur.
 */
export function AuthForm({ lang = "fr" }: { lang?: UiLang }) {
  const t = tr(lang).auth;
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("mode") === "login") setMode("login");
    setError(q.get("error"));
  }, []);

  return (
    <form className="card" method="post" action="/api/auth/form" style={{ display: "grid", gap: 14 }} aria-label={lang === "fr" ? "Espace parents" : "فضاء الآباء"}>
      <input type="hidden" name="mode" value={mode} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className={`btn btn-small ${mode === "signup" ? "btn-teal" : ""}`} onClick={() => setMode("signup")}>{t.create}</button>
        <button type="button" className={`btn btn-small ${mode === "login" ? "btn-teal" : ""}`} onClick={() => setMode("login")}>{t.login}</button>
      </div>
      <h3 style={{ margin: 0 }}>{mode === "signup" ? t.create : t.login}</h3>
      <label className="field">{t.email}<input type="email" name="email" required autoComplete="email" placeholder="parent@exemple.ma" /></label>
      <label className="field">{t.password}<input type="password" name="password" required minLength={10} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></label>
      {mode === "signup" ? (
        <>
          <label className="check"><input type="checkbox" name="isParent" required /> {t.isParent}</label>
          <label className="check"><input type="checkbox" name="consent" required /><span>{t.consent} <a href="/confidentialite">↗</a></span></label>
        </>
      ) : <p className="muted" style={{ fontSize: 13, margin: 0 }}>{t.forgot}</p>}
      {error && <div className="err" role="alert">{trError(error, lang)}</div>}
      <button type="submit" className="btn btn-gold">{mode === "signup" ? t.submitCreate : t.submitLogin}</button>
    </form>
  );
}
