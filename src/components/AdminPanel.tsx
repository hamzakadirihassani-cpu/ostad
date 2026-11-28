"use client";
import { useEffect, useState } from "react";

type Overview = {
  users: { families: number; demos: number; children: number; newFamilies7d: number };
  sessions: { total: number; last7d: number; attempts7d: number; success7d: number };
  plans: { plan: string; n: number }[];
  costs: { totals: { calls: number; usd: number; input_tokens: number; output_tokens: number }; byTask: { task: string; model: string; calls: number; usd: number; avg_ms: number }[]; errors: { task: string; outcome: string; n: number }[] };
  alerts: number;
  programme: { id: string; grade: number; chapter: string; title: string; verification: string; generator: string; prerequisites: number }[];
  sources: { id: string; title: string; publisher: string; url: string | null }[];
  generators: string[];
  teachers: { provider: string | null; chatModel: string | null; visionModel: string | null; voice: { model: string; voices: Record<string, string> } | null };
};
const SECTIONS = ["Vue générale", "Utilisateurs", "Programme", "Exercices", "Professeurs IA", "Abonnements", "Coûts et erreurs"] as const;
const VER: Record<string, string> = { verified_official: "Vérifié (officiel)", aligned_secondary: "À vérifier", pedagogical_prerequisite: "Prérequis équipe" };

export function AdminPanel() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sec, setSec] = useState<(typeof SECTIONS)[number]>("Vue générale");
  const load = async (tk: string) => {
    setErr(null);
    const r = await fetch("/api/admin/overview", { headers: { Authorization: `Bearer ${tk}` } });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); setData(null); return; }
    setData(d);
    try { sessionStorage.setItem("ostad.admin", tk); } catch {}
  };
  useEffect(() => { try { const tk = sessionStorage.getItem("ostad.admin"); if (tk) { setToken(tk); void load(tk); } } catch {} }, []);

  if (!data) {
    return (
      <form className="card" style={{ maxWidth: 480, display: "grid", gap: 12 }} onSubmit={(e) => { e.preventDefault(); void load(token); }}>
        <label className="field">Jeton administrateur<input type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" /></label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn btn-teal">Accéder</button>
      </form>
    );
  }
  const d = data;
  const usd = Number(d.costs.totals.usd ?? 0);
  return (
    <div className="admin">
      <nav className="card admin-nav" aria-label="Navigation administration">
        <h3>Navigation</h3>
        {SECTIONS.map((s) => <button key={s} className={sec === s ? "on" : ""} onClick={() => setSec(s)}>{s}</button>)}
        <button onClick={() => { try { sessionStorage.removeItem("ostad.admin"); } catch {} setData(null); setToken(""); }}>Se déconnecter</button>
      </nav>
      <div style={{ display: "grid", gap: 18 }}>
        {sec === "Vue générale" && (
          <>
            <div className="card"><h3>Indicateurs opérationnels</h3><p className="card-sub">Valeurs réelles de la base.</p>
              <div className="kpis"><div className="kpi"><strong>{d.users.families}</strong>familles</div><div className="kpi"><strong>{d.users.children}</strong>enfants</div><div className="kpi"><strong>{d.sessions.last7d}</strong>séances (7 j)</div><div className="kpi"><strong>{usd.toFixed(3)} $</strong>coût IA enregistré</div><div className="kpi"><strong>{d.alerts}</strong>alertes non lues</div></div>
            </div>
            <div className="card"><h3>Validation pédagogique</h3><p className="card-sub">Gestion des contenus par compétence</p>
              {(["aligned_secondary", "verified_official"] as const).map((v) => <div key={v} className="row-item"><span>Mathématiques — {VER[v]}</span><span className="st st-fragile">{d.programme.filter((p) => p.verification === v).length} notion(s)</span></div>)}
              <div className="row-item"><span>Historique des tests</span><a className="st st-mastered" href="https://github.com/hamzakadirihassani-cpu/ostad/blob/main/TEST_REPORT.md" target="_blank" rel="noreferrer">Consulter</a></div>
            </div>
          </>
        )}
        {sec === "Utilisateurs" && <div className="card"><h3>Utilisateurs</h3>{[["Familles inscrites", d.users.families], ["Nouvelles familles (7 j)", d.users.newFamilies7d], ["Comptes d'essai sans inscription", d.users.demos], ["Enfants", d.users.children], ["Séances au total", d.sessions.total], ["Exercices (7 j)", d.sessions.attempts7d], ["Taux de réussite (7 j)", d.sessions.attempts7d ? `${Math.round((100 * d.sessions.success7d) / d.sessions.attempts7d)} %` : "—"]].map(([k, v]) => <div key={String(k)} className="row-item"><span>{k}</span><span>{v}</span></div>)}<p className="foot-note">Aucune donnée personnelle d&apos;enfant n&apos;est affichée ici.</p></div>}
        {sec === "Programme" && <div className="card" style={{ overflowX: "auto" }}><h3>Programme — Maroc, primaire, mathématiques</h3><table className="skills"><thead><tr><th>Notion</th><th>Année</th><th>Chapitre</th><th>Statut</th></tr></thead><tbody>{d.programme.map((p) => <tr key={p.id}><td>{p.title}</td><td>{p.grade}AP</td><td>{p.chapter}</td><td className={p.verification === "verified_official" ? "lvl-mastered" : "lvl-fragile"}>{VER[p.verification]}</td></tr>)}</tbody></table><h3 style={{ marginTop: 18 }}>Sources</h3>{d.sources.map((s) => <div key={s.id} className="row-item"><span>{s.title} <span className="muted" style={{ fontWeight: 500 }}>— {s.publisher}</span></span>{s.url ? <a className="st" href={s.url} target="_blank" rel="noreferrer">Ouvrir</a> : <span className="st st-gap">À obtenir</span>}</div>)}</div>}
        {sec === "Exercices" && <div className="card"><h3>Générateurs d&apos;exercices</h3><p className="card-sub">Chaque exercice est recalculé par un solveur indépendant avant affichage.</p>{d.generators.map((g) => <div key={g} className="row-item"><span>{g}</span><span className="st st-mastered">{d.programme.filter((p) => p.generator === g).map((p) => `${p.grade}AP`).join(", ") || "—"}</span></div>)}</div>}
        {sec === "Professeurs IA" && <div className="card"><h3>Professeurs IA</h3>{[["Fournisseur IA", d.teachers.provider ?? "aucun (mode déterministe)"], ["Modèle questions libres", d.teachers.chatModel ?? "—"], ["Modèle lecture de photos", d.teachers.visionModel ?? "—"], ["Voix neuronale", d.teachers.voice ? `${d.teachers.voice.model} · Salma : ${d.teachers.voice.voices.salma} · Amine : ${d.teachers.voice.voices.amine}` : "désactivée (voix du navigateur)"]].map(([k, v]) => <div key={k} className="row-item"><span>{k}</span><span className="muted">{v}</span></div>)}</div>}
        {sec === "Abonnements" && <div className="card"><h3>Abonnements</h3>{d.plans.length ? d.plans.map((p) => <div key={p.plan} className="row-item"><span>{p.plan === "trial" ? "Essai 14 jours" : p.plan === "demo" ? "Essai sans compte" : p.plan}</span><span>{p.n}</span></div>) : <div className="empty">Aucun compte.</div>}<p className="foot-note">Paiement non activé : aucune formule payante n&apos;est ouverte.</p></div>}
        {sec === "Coûts et erreurs" && <div className="card" style={{ overflowX: "auto" }}><h3>Coûts IA</h3><p className="card-sub">{d.costs.totals.calls} appels · {Number(d.costs.totals.input_tokens)} tokens entrée · {Number(d.costs.totals.output_tokens)} tokens sortie · {usd.toFixed(4)} $ (0 si tarif non renseigné)</p><table className="skills"><thead><tr><th>Tâche</th><th>Modèle</th><th>Appels</th><th>Coût $</th><th>Latence moy.</th></tr></thead><tbody>{d.costs.byTask.map((r, i) => <tr key={i}><td>{r.task}</td><td>{r.model}</td><td>{r.calls}</td><td>{Number(r.usd).toFixed(4)}</td><td>{Number(r.avg_ms)} ms</td></tr>)}</tbody></table><h3 style={{ marginTop: 18 }}>Erreurs et rejets</h3>{d.costs.errors.length ? d.costs.errors.map((e, i) => <div key={i} className="row-item"><span>{e.task} — {e.outcome}</span><span>{e.n}</span></div>) : <div className="empty">Aucune erreur enregistrée.</div>}</div>}
      </div>
    </div>
  );
}
