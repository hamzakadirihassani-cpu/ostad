"use client";
import { useEffect, useState } from "react";

type Report = {
  child: { id: string; name: string; grade: number; lang: string };
  bySkill: { id: string; title: { fr: string }; grade: number; chapter: string; level: string; pKnown: number | null; attempts: number; errors: Record<string, number>; nextReview: string | null; verification: string }[];
  sessions: { id: string; mode: string; started_at: string; summary: { total?: number; correct?: number; practiced?: string[]; misconceptions?: string[]; minutes?: number; gaps?: string[] } | null }[];
  minutesWeek: number;
  results: { total: number; correct: number };
  previous: { total: number; correct: number };
  misconceptions: { misconception: string; n: number }[];
  alerts: { id: number; category: string; excerpt: string; at: string; acknowledged: number }[];
  plan: { week: number; sessions: { skills: string[]; focus: string }[] }[] | null;
  recommendations: { skill: string; title: { fr: string }; text: string }[];
  settings: { maxMinutes: number; allowedStart: string; allowedEnd: string; weeklyGoalMinutes: number; aiEnabled: boolean };
  aiAvailable: boolean;
};

const LVL: Record<string, string> = { mastered: "Acquis", fragile: "En cours", gap: "À renforcer", unknown: "À découvrir" };
const hm = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`);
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

export function LogoutButton({ className = "btn-outline" }: { className?: string }) {
  return <button className={className} onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}>Déconnexion</button>;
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

      {(() => {
        const own = r.bySkill.filter((k) => k.grade <= r.child.grade);
        const mPct = own.length ? Math.round((100 * own.filter((k) => k.level === "mastered").length) / own.length) : 0;
        const rate = (x: { total: number; correct: number }) => (x.total ? (100 * x.correct) / x.total : null);
        const now = rate(r.results), before = rate(r.previous);
        const evo = now !== null && before !== null ? Math.round(now - before) : null;
        const chapters = [...new Set(own.map((k) => k.chapter))].map((ch) => {
          const ks = own.filter((k) => k.chapter === ch);
          return { ch, v: Math.round((100 * ks.reduce((a, k) => a + (k.pKnown ?? 0), 0)) / ks.length), seen: ks.some((k) => k.attempts > 0 || k.pKnown !== null) };
        });
        return (
          <>
            <div className="grid-4" data-testid="kpis">
              <div className="card"><div className="stat-label">Maîtrise</div><div className="stat">{mPct} %</div><div className="muted" style={{ fontSize: 13 }}>{mastered} notion(s) acquise(s) sur {own.length}</div></div>
              <div className="card"><div className="stat-label">Temps de cours</div><div className="stat">{hm(r.minutesWeek)}</div><div className="bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, (100 * r.minutesWeek) / Math.max(1, s.weeklyGoalMinutes))}%` }} /></div><div className="muted" style={{ fontSize: 13 }}>Objectif : {hm(s.weeklyGoalMinutes)}</div></div>
              <div className="card"><div className="stat-label">Exercices</div><div className="stat">{r.results.total}</div><div className="muted" style={{ fontSize: 13 }}>{pct} % réussis cette semaine</div></div>
              <div className="card"><div className="stat-label">Évolution</div><div className="stat">{evo === null ? "—" : `${evo > 0 ? "+" : ""}${evo} pts`}</div><div className="muted" style={{ fontSize: 13 }}>{evo === null ? "Disponible après 2 semaines d'activité" : "Réussite vs semaine précédente"}</div></div>
            </div>
            <div className="grid-2">
              <div className="card">
                <h3>Compétences</h3>
                <p className="card-sub">Progression par domaine (estimation de maîtrise)</p>
                {chapters.map((c) => <div key={c.ch} className="domain"><div style={{ display: "flex", justifyContent: "space-between" }}><span>{c.ch}</span><span className="muted">{c.seen ? `${c.v} %` : "—"}</span></div><div className="bar"><span style={{ width: `${c.v}%` }} /></div></div>)}
              </div>
              <div className="card">
                <h3>Recommandations</h3>
                <p className="card-sub">Priorités de la semaine</p>
                {r.recommendations.length === 0 && <div className="empty">Lancez « Évaluation » dans l&apos;espace enfant pour obtenir des priorités.</div>}
                {r.recommendations.map((x, i) => <div key={x.skill} className="row-item"><span>{x.title.fr}</span><span className={`st ${i === 0 ? "st-gap" : "st-fragile"}`}>{i === 0 ? "Priorité" : "À renforcer"}</span></div>)}
                {r.sessions.length > 0 && <div className="row-item"><span>Compte rendu de la dernière séance</span><a className="st st-mastered" href="#comptes-rendus">Disponible</a></div>}
                <h3 style={{ marginTop: 18 }}>Difficultés repérées</h3>
                {r.misconceptions.length === 0 ? <p className="muted">Aucune erreur récurrente pour l&apos;instant.</p> : <ul>{r.misconceptions.map((m) => <li key={m.misconception}>{MIS[m.misconception] ?? m.misconception} <span className="muted">({m.n}×)</span></li>)}</ul>}
              </div>
            </div>
          </>
        );
      })()}

      <div className="grid-2">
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

      <div className="card">
        <h3>Suivi des compétences</h3>
        <p className="card-sub">Mathématiques · statuts calculés à partir des exercices réellement faits</p>
        {r.bySkill.filter((k) => k.grade <= Math.max(r.child.grade, 1) + 1).map((k) => (
          <div key={k.id} className="row-item">
            <span>{k.title.fr} <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>· {k.grade}AP{k.level === "mastered" && k.nextReview ? ` · révision le ${new Date(k.nextReview).toLocaleDateString("fr-MA")}` : ""}</span></span>
            <span className={`st st-${k.level}`}>{LVL[k.level]}</span>
          </div>
        ))}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <a className="btn btn-teal" href="/api/parent/export">Exporter le bilan (JSON)</a>
          <button className="btn" onClick={() => window.print()}>Imprimer</button>
        </div>
        <p className="foot-note">Contenus alignés sur le programme marocain d&apos;après des sources secondaires ; l&apos;année exacte de chaque notion reste à confirmer sur le document officiel du ministère.</p>
      </div>

      <div className="card">
        <h3 id="comptes-rendus">Comptes rendus des séances</h3>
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
