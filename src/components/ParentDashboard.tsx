"use client";
import { useEffect, useState } from "react";

type Report = {
  child: { id: string; name: string; grade: number; lang: string };
  bySkill: { id: string; title: { fr: string }; grade: number; chapter: string; level: string; pKnown: number | null; attempts: number; errors: Record<string, number>; nextReview: string | null; verification: string }[];
  sessions: { id: string; mode: string; started_at: string; summary: { total?: number; correct?: number; practiced?: string[]; misconceptions?: string[]; minutes?: number; gaps?: string[] } | null }[];
  minutesWeek: number;
  results: { total: number; correct: number };
  misconceptions: { misconception: string; n: number }[];
  alerts: { id: number; category: string; excerpt: string; at: string; acknowledged: number }[];
  plan: { week: number; sessions: { skills: string[]; focus: string }[] }[] | null;
  recommendations: { skill: string; title: { fr: string }; text: string }[];
  settings: { maxMinutes: number; allowedStart: string; allowedEnd: string; weeklyGoalMinutes: number; aiEnabled: boolean };
  aiAvailable: boolean;
};

const LVL: Record<string, string> = { mastered: "Acquis", fragile: "Fragile", gap: "À travailler", unknown: "Pas encore vu" };
const MIS: Record<string, string> = {
  forgot_carry: "Oublie la retenue (addition)", smaller_from_larger: "Soustrait le petit chiffre du grand", forgot_borrow: "Oublie la retenue (soustraction)",
  added_instead: "Additionne au lieu de multiplier", table_slip: "Erreurs dans les tables", mul_forgot_carry: "Oublie la retenue (multiplication)",
  multiplied_instead: "Multiplie au lieu de diviser", subtracted_once: "Confond partage et soustraction", table_unknown: "Ne relie pas division et tables",
  remainder_too_big: "Reste plus grand que le diviseur", ignored_remainder: "Oublie le reste", qr_inconsistent: "Quotient et reste incohérents",
  fraction_inverted: "Inverse numérateur et dénominateur", part_over_rest: "Compare parts coloriées / non coloriées", compared_units_first: "Compare les unités avant les dizaines",
  reversed_positions: "Confond la position des chiffres", carry_misplaced: "Retenue mal placée",
};
const ALERT: Record<string, string> = { self_harm: "Propos inquiétants (mal-être)", abuse: "Propos évoquant des violences", bullying: "Propos évoquant du harcèlement", distress: "Peur ou tristesse exprimée" };
const NAMES: Record<string, string> = {};

export function LogoutButton() {
  return <button className="btn" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}>Déconnexion</button>;
}

export function ParentDashboard({ childId }: { childId: string }) {
  const [r, setR] = useState<Report | null>(null);
  const [s, setS] = useState<Report["settings"] | null>(null);
  const [saved, setSaved] = useState(false);
  const load = () => fetch(`/api/parent/report?childId=${childId}`).then((x) => x.json()).then((d: Report) => { setR(d); setS(d.settings); d.bySkill.forEach((k) => (NAMES[k.id] = k.title.fr)); });
  useEffect(() => { load(); }, [childId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r || !s) return <p className="muted">Chargement…</p>;

  const save = async () => {
    await fetch(`/api/children/${childId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };
  const pct = r.results.total ? Math.round((100 * r.results.correct) / r.results.total) : 0;
  const mastered = r.bySkill.filter((k) => k.level === "mastered").length;
  const newAlerts = r.alerts.filter((a) => !a.acknowledged);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {newAlerts.length > 0 && (
        <div className="card" style={{ borderColor: "#f59e0b", background: "#fffbeb" }} role="alert">
          <strong>⚠️ À lire avec attention</strong>
          <p style={{ margin: "6px 0" }}>Pendant une séance, votre enfant a écrit des mots qui peuvent indiquer une situation difficile. Ostad lui a conseillé de vous en parler. Nous vous recommandons d&apos;en discuter calmement avec lui et, si besoin, de contacter son enseignant ou un professionnel de santé.</p>
          {newAlerts.map((a) => (
            <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
              <span className="tag" style={{ background: "#fde68a", color: "#78350f" }}>{ALERT[a.category] ?? a.category}</span>
              <span className="muted">{new Date(a.at).toLocaleString("fr-MA")} — « {a.excerpt} »</span>
              <button className="btn" onClick={async () => { await fetch("/api/parent/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, alertId: a.id }) }); load(); }}>J&apos;ai pris connaissance</button>
            </div>
          ))}
        </div>
      )}

      <div className="grid-2">
        <div className="card"><div className="muted">Temps cette semaine</div><div className="stat">{r.minutesWeek} min</div><div className="bar"><span style={{ width: `${Math.min(100, (100 * r.minutesWeek) / Math.max(1, s.weeklyGoalMinutes))}%` }} /></div><div className="muted" style={{ fontSize: 13 }}>Objectif : {s.weeklyGoalMinutes} min</div></div>
        <div className="card"><div className="muted">Réussite (7 jours)</div><div className="stat">{pct}%</div><div className="muted" style={{ fontSize: 13 }}>{r.results.correct} / {r.results.total} exercices</div></div>
        <div className="card"><div className="muted">Notions acquises</div><div className="stat">{mastered} / {r.bySkill.filter((k) => k.grade <= r.child.grade).length}</div><div className="muted" style={{ fontSize: 13 }}>jusqu&apos;à la {r.child.grade}e année</div></div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Recommandations</h3>
          {r.recommendations.length === 0 && <p className="muted">Lancez « Faisons connaissance » pour obtenir un parcours personnalisé.</p>}
          {r.recommendations.map((x) => <p key={x.skill}><strong>{x.title.fr}</strong><br /><span className="muted">{x.text}</span></p>)}
          <h3>Difficultés repérées</h3>
          {r.misconceptions.length === 0 ? <p className="muted">Aucune erreur récurrente pour l&apos;instant.</p> : <ul>{r.misconceptions.map((m) => <li key={m.misconception}>{MIS[m.misconception] ?? m.misconception} <span className="muted">({m.n}×)</span></li>)}</ul>}
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Réglages</h3>
          <div style={{ display: "grid", gap: 10 }}>
            <label className="field">Durée maximale d&apos;une séance (minutes)<input type="number" min={5} max={90} value={s.maxMinutes} onChange={(e) => setS({ ...s, maxMinutes: Number(e.target.value) })} /></label>
            <div style={{ display: "flex", gap: 10 }}>
              <label className="field" style={{ flex: 1 }}>Autorisé de<input type="time" value={s.allowedStart} onChange={(e) => setS({ ...s, allowedStart: e.target.value })} /></label>
              <label className="field" style={{ flex: 1 }}>à<input type="time" value={s.allowedEnd} onChange={(e) => setS({ ...s, allowedEnd: e.target.value })} /></label>
            </div>
            <label className="field">Objectif hebdomadaire (minutes)<input type="number" min={0} max={600} value={s.weeklyGoalMinutes} onChange={(e) => setS({ ...s, weeklyGoalMinutes: Number(e.target.value) })} /></label>
            <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={s.aiEnabled} onChange={(e) => setS({ ...s, aiEnabled: e.target.checked })} /> Autoriser l&apos;IA générative (questions libres, lecture de photos){!r.aiAvailable && <span className="muted"> — non configurée sur ce serveur</span>}</label>
            <button className="btn btn-primary" onClick={save}>{saved ? "Enregistré ✓" : "Enregistrer"}</button>
          </div>
        </div>
      </div>

      {r.plan && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Parcours personnalisé</h3>
          <div className="grid-2">{r.plan.map((w) => (
            <div key={w.week}><strong>Semaine {w.week}</strong><ul style={{ paddingInlineStart: 18 }}>{w.sessions.map((x, i) => <li key={i}>{x.focus} : {x.skills.map((id) => NAMES[id] ?? id).join(", ")}</li>)}{w.sessions.length === 0 && <li className="muted">Consolidation libre</li>}</ul></div>
          ))}</div>
        </div>
      )}

      <div className="card" style={{ overflowX: "auto" }}>
        <h3 style={{ marginTop: 0 }}>Compétences — Mathématiques</h3>
        <table className="skills">
          <thead><tr><th>Notion</th><th>Année</th><th>Niveau</th><th>Maîtrise</th><th>Prochaine révision</th></tr></thead>
          <tbody>{r.bySkill.map((k) => (
            <tr key={k.id}>
              <td>{k.title.fr}{k.verification !== "verified_official" && <span className="muted" title="Placement par année à confirmer contre le programme officiel"> *</span>}</td>
              <td>{k.grade}</td>
              <td className={`lvl-${k.level}`}>{LVL[k.level]}</td>
              <td style={{ minWidth: 100 }}>{k.pKnown !== null ? <div className="bar"><span style={{ width: `${Math.round(k.pKnown * 100)}%` }} /></div> : "—"}</td>
              <td className="muted">{k.nextReview && k.level === "mastered" ? new Date(k.nextReview).toLocaleDateString("fr-MA") : "—"}</td>
            </tr>
          ))}</tbody>
        </table>
        <p className="muted" style={{ fontSize: 12 }}>* Notion alignée sur le programme marocain d&apos;après une source secondaire (TIMSS 2023) ; l&apos;année exacte reste à confirmer sur le programme officiel.</p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Comptes rendus des séances</h3>
        {r.sessions.length === 0 && <p className="muted">Aucune séance.</p>}
        {r.sessions.map((x) => (
          <p key={x.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
            <strong>{new Date(x.started_at).toLocaleString("fr-MA")}</strong> · {x.mode === "placement" ? "Évaluation initiale" : "Cours"}<br />
            {x.summary ? (
              x.mode === "placement"
                ? <span className="muted">Lacunes repérées : {(x.summary.gaps ?? []).map((id) => NAMES[id] ?? id).join(", ") || "aucune"}</span>
                : <span className="muted">{x.summary.correct}/{x.summary.total} réussis · {x.summary.minutes} min · {(x.summary.practiced ?? []).map((id) => NAMES[id] ?? id).join(", ")}</span>
            ) : <span className="muted">Séance non terminée</span>}
          </p>
        ))}
      </div>
    </div>
  );
}

export function DeleteAccount() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="card" style={{ display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0 }}>Supprimer définitivement le compte</h3>
      <p className="muted" style={{ margin: 0 }}>Toutes les données de la famille seront effacées. Pensez à les exporter avant.</p>
      <label className="field">Mot de passe<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      {err && <div className="err">{err}</div>}
      <button className="btn" style={{ borderColor: "#b91c1c", color: "#b91c1c" }} onClick={async () => {
        if (!confirm("Supprimer définitivement toutes les données ?")) return;
        const res = await fetch("/api/parent/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
        if (res.ok) window.location.href = "/"; else setErr((await res.json()).error);
      }}>Supprimer</button>
    </div>
  );
}
