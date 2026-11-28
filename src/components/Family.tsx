"use client";
import { useEffect, useState } from "react";

type Child = { id: string; display_name: string; grade: number; lang: string };

export function Family() {
  const [children, setChildren] = useState<Child[]>([]);
  const [form, setForm] = useState({ displayName: "", grade: 3, lang: "fr" });
  const [error, setError] = useState<string | null>(null);
  const load = () => fetch("/api/children").then((r) => r.json()).then((d) => setChildren(d.children ?? []));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/children", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const d = await res.json();
    if (!res.ok) return setError(d.error);
    setForm({ displayName: "", grade: 3, lang: "fr" }); setError(null); load();
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="grid-2">
        {children.map((c) => (
          <div key={c.id} className="card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 20 }}>{c.display_name}</strong>
              <span className="tag">{c.grade === 1 ? "1re" : `${c.grade}e`} année primaire ({c.grade}AP)</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a className="btn btn-sun" href={`/classe/${c.id}`}>Lancer la séance ▶</a>
              <a className="btn" href={`/famille/${c.id}`}>Suivi &amp; réglages</a>
            </div>
          </div>
        ))}
      </div>
      <form className="card" onSubmit={add} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", alignItems: "end" }}>
        <label className="field">Prénom ou surnom<input required maxLength={30} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder="ex. Yasmine" /></label>
        <label className="field">Année<select value={form.grade} onChange={(e) => setForm({ ...form, grade: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g === 1 ? "1re" : `${g}e`} année primaire ({g}AP)</option>)}</select></label>
        <label className="field">Langue préférée<select value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value })}><option value="fr">Français</option><option value="ar">العربية</option><option value="darija">الدارجة</option></select></label>
        <button className="btn btn-primary">Ajouter un enfant</button>
        {error && <div className="err">{error}</div>}
      </form>
      <p className="muted" style={{ fontSize: 13 }}>Nous ne demandons ni nom de famille, ni date de naissance, ni photo de l&apos;enfant. Contenu disponible aujourd&apos;hui : mathématiques, 1re à 4e année (parcours centré sur la 3e). Les autres matières arrivent progressivement.</p>
    </div>
  );
}
