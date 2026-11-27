"use client";
import { useState } from "react";

export function AuthForm() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [isParent, setIsParent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, consent, isParent }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error);
    window.location.href = "/famille";
  };

  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gap: 14 }} aria-label="Espace parents">
      <div style={{ display: "flex", gap: 6 }}>
        <button type="button" className={`btn ${mode === "signup" ? "btn-primary" : ""}`} onClick={() => setMode("signup")}>Créer un compte famille</button>
        <button type="button" className={`btn ${mode === "login" ? "btn-primary" : ""}`} onClick={() => setMode("login")}>Se connecter</button>
      </div>
      <label className="field">E-mail du parent<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <label className="field">Mot de passe (10 caractères min.)<input type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></label>
      {mode === "signup" && (
        <>
          <label style={{ display: "flex", gap: 10, fontSize: 14 }}><input type="checkbox" checked={isParent} onChange={(e) => setIsParent(e.target.checked)} /> Je suis le parent ou le tuteur légal des enfants que j&apos;inscris.</label>
          <label style={{ display: "flex", gap: 10, fontSize: 14 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>J&apos;accepte le traitement des données de mes enfants décrit dans la <a href="/confidentialite">politique de confidentialité</a> : prénom ou surnom, année scolaire, résultats d&apos;apprentissage. Aucune publicité, aucune revente. Je peux exporter ou supprimer ces données à tout moment.</span>
          </label>
        </>
      )}
      {error && <div className="err" role="alert">{error}</div>}
      <button className="btn btn-sun" disabled={busy || (mode === "signup" && (!consent || !isParent))}>{mode === "signup" ? "Commencer l'essai gratuit de 14 jours" : "Se connecter"}</button>
    </form>
  );
}
