"use client";
import { useEffect, useState } from "react";

/**
 * Formulaire parent. Envoi HTML natif (POST /api/auth/form) : fonctionne même si
 * JavaScript est bloqué ou ne démarre pas. JavaScript ne sert qu'à changer d'onglet.
 */
export function AuthForm() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("mode") === "login") setMode("login");
    setError(q.get("error"));
  }, []);

  return (
    <form className="card" method="post" action="/api/auth/form" style={{ display: "grid", gap: 14 }} aria-label="Espace parents">
      <input type="hidden" name="mode" value={mode} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" className={`btn ${mode === "signup" ? "btn-primary" : ""}`} onClick={() => setMode("signup")}>Créer un compte famille</button>
        <button type="button" className={`btn ${mode === "login" ? "btn-primary" : ""}`} onClick={() => setMode("login")}>Se connecter</button>
      </div>
      <label className="field">E-mail du parent<input type="email" name="email" required autoComplete="email" /></label>
      <label className="field">Mot de passe (10 caractères min.)<input type="password" name="password" required minLength={10} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></label>
      {mode === "signup" && (
        <>
          <label style={{ display: "flex", gap: 10, fontSize: 14 }}><input type="checkbox" name="isParent" required /> Je suis le parent ou le tuteur légal des enfants que j&apos;inscris.</label>
          <label style={{ display: "flex", gap: 10, fontSize: 14 }}>
            <input type="checkbox" name="consent" required />
            <span>J&apos;accepte le traitement des données de mes enfants décrit dans la <a href="/confidentialite">politique de confidentialité</a> : prénom ou surnom, année scolaire, résultats d&apos;apprentissage. Aucune publicité, aucune revente. Je peux exporter ou supprimer ces données à tout moment.</span>
          </label>
        </>
      )}
      {error && <div className="err" role="alert">{error}</div>}
      <button type="submit" className="btn btn-sun">{mode === "signup" ? "Commencer l'essai gratuit de 14 jours" : "Se connecter"}</button>
    </form>
  );
}
