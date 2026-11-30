"use client";
import { useEffect, useState } from "react";
import { pick, trError, type UiLang } from "@/lib/i18n";

type Child = { id: string; display_name: string; grade: number; lang: string };

export function Family({ lang = "fr" }: { lang?: UiLang }) {
  const L = pick(lang);
  const childLang = lang === "fr" ? "fr" : lang;
  const gradeName = (g: number) => L(`${g === 1 ? "1re" : `${g}e`} année primaire (${g}AP)`, `السنة ${["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة"][g]} ابتدائي (${g}AP)`);
  const [children, setChildren] = useState<Child[]>([]);
  const [form, setForm] = useState({ displayName: "", grade: 3, lang: childLang });
  const [error, setError] = useState<string | null>(null);
  const load = () => fetch("/api/children").then((r) => r.json()).then((d) => setChildren(d.children ?? []));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/children", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const d = await res.json();
    if (!res.ok) return setError(d.error);
    setForm({ displayName: "", grade: 3, lang: childLang }); setError(null); load();
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="grid-2">
        {children.map((c) => (
          <div key={c.id} className="card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 20 }}>{c.display_name}</strong>
              <span className="tag">{gradeName(c.grade)}</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a className="btn btn-sun" href={`/classe/${c.id}`}>{L("Lancer la séance", "ابدأ الحصة", "بدا الحصة")} <span className="go" aria-hidden>▶</span></a>
              <a className="btn" href={`/famille/${c.id}`}>{L("Suivi & réglages", "المتابعة والإعدادات")}</a>
            </div>
          </div>
        ))}
      </div>
      <form className="card" onSubmit={add} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", alignItems: "end" }}>
        <label className="field">{L("Prénom ou surnom", "الاسم الشخصي أو اللقب")}<input required maxLength={30} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder={L("ex. Yasmine", "مثلا: ياسمين")} /></label>
        <label className="field">{L("Année", "السنة")}<select value={form.grade} onChange={(e) => setForm({ ...form, grade: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{gradeName(g)}</option>)}</select></label>
        <label className="field">{L("Langue préférée", "اللغة المفضلة")}<select value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value })}><option value="fr">{L("Français", "الفرنسية")}</option><option value="ar">العربية</option><option value="darija">الدارجة</option></select></label>
        <button className="btn btn-primary">{L("Ajouter un enfant", "إضافة طفل", "زيد طفل")}</button>
        {error && <div className="err">{trError(error, lang)}</div>}
      </form>
      <p className="muted" style={{ fontSize: 13 }}>{L("Nous ne demandons ni nom de famille, ni date de naissance, ni photo de l'enfant. Contenu disponible aujourd'hui : mathématiques, 1re à 4e année (parcours centré sur la 3e). Les autres matières arrivent progressivement.", "لا نطلب الاسم العائلي ولا تاريخ الميلاد ولا صورة الطفل. المحتوى المتوفر اليوم: الرياضيات من السنة الأولى إلى الرابعة (مسار مركز على السنة الثالثة). المواد الأخرى قادمة تدريجيا.")}</p>
    </div>
  );
}
