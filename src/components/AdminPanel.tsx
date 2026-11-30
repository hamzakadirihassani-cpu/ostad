"use client";
import { useEffect, useState } from "react";
import { pick, trError, type UiLang } from "@/lib/i18n";

type Overview = {
  users: { families: number; demos: number; children: number; newFamilies7d: number };
  sessions: { total: number; last7d: number; attempts7d: number; success7d: number };
  plans: { plan: string; n: number }[];
  costs: { totals: { calls: number; usd: number; input_tokens: number; output_tokens: number }; byTask: { task: string; model: string; calls: number; usd: number; avg_ms: number }[]; errors: { task: string; outcome: string; n: number }[] };
  alerts: number;
  programme: { id: string; grade: number; chapter: string; title: string; titleAr?: string; verification: string; generator: string; prerequisites: number }[];
  sources: { id: string; title: string; publisher: string; url: string | null }[];
  generators: string[];
  teachers: { provider: string | null; chatModel: string | null; visionModel: string | null; voice: { model: string; voices: Record<string, string> } | null };
};
const SECTIONS = ["Vue générale", "Utilisateurs", "Programme", "Exercices", "Professeurs IA", "Abonnements", "Coûts et erreurs"] as const;
const SECTION_AR: Record<(typeof SECTIONS)[number], string> = { "Vue générale": "نظرة عامة", Utilisateurs: "المستخدمون", Programme: "البرنامج", Exercices: "التمارين", "Professeurs IA": "الأساتذة الأذكياء", Abonnements: "الاشتراكات", "Coûts et erreurs": "التكاليف والأخطاء" };
const CHAPTER_AR: Record<string, string> = { Nombres: "الأعداد", "Opérations": "العمليات", Multiplication: "الضرب", Division: "القسمة", Fractions: "الكسور", Mesures: "القياس", "Géométrie": "الهندسة", "Proportionnalité": "التناسبية", "Nombres décimaux": "الأعداد العشرية" };

export function AdminPanel({ lang = "fr" }: { lang?: UiLang }) {
  const L = pick(lang);
  const VER: Record<string, string> = { verified_official: L("Vérifié (officiel)", "مُتحقق (رسمي)"), aligned_secondary: L("À vérifier", "للتحقق"), pedagogical_prerequisite: L("Prérequis équipe", "مكتسب قبلي (الفريق)") };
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
        <label className="field">{L("Jeton administrateur", "رمز المسؤول")}<input type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" /></label>
        {err && <div className="err" role="alert">{trError(err, lang)}</div>}
        <button className="btn btn-teal">{L("Accéder", "دخول")}</button>
      </form>
    );
  }
  const d = data;
  const usd = Number(d.costs.totals.usd ?? 0);
  return (
    <div className="admin">
      <nav className="card admin-nav" aria-label={L("Navigation administration", "تنقل الإدارة")}>
        <h3>{L("Navigation", "التنقل")}</h3>
        {SECTIONS.map((s) => <button key={s} className={sec === s ? "on" : ""} onClick={() => setSec(s)}>{lang === "fr" ? s : SECTION_AR[s]}</button>)}
        <button onClick={() => { try { sessionStorage.removeItem("ostad.admin"); } catch {} setData(null); setToken(""); }}>{L("Se déconnecter", "خروج")}</button>
      </nav>
      <div style={{ display: "grid", gap: 18 }}>
        {sec === "Vue générale" && (
          <>
            <div className="card"><h3>{L("Indicateurs opérationnels", "مؤشرات التشغيل")}</h3><p className="card-sub">{L("Valeurs réelles de la base.", "قيم حقيقية من قاعدة المعطيات.")}</p>
              <div className="kpis"><div className="kpi"><strong>{d.users.families}</strong>{L("familles", "عائلات")}</div><div className="kpi"><strong>{d.users.children}</strong>{L("enfants", "أطفال")}</div><div className="kpi"><strong>{d.sessions.last7d}</strong>{L("séances (7 j)", "حصص (7 أيام)")}</div><div className="kpi"><strong>{usd.toFixed(3)} $</strong>{L("coût IA enregistré", "تكلفة الذكاء الاصطناعي المسجلة")}</div><div className="kpi"><strong>{d.alerts}</strong>{L("alertes non lues", "تنبيهات غير مقروءة")}</div></div>
            </div>
            <div className="card"><h3>{L("Validation pédagogique", "المصادقة التربوية")}</h3><p className="card-sub">{L("Gestion des contenus par compétence", "تدبير المحتويات حسب الكفاية")}</p>
              {(["aligned_secondary", "verified_official"] as const).map((v) => <div key={v} className="row-item"><span>{L("Mathématiques", "الرياضيات")} — {VER[v]}</span><span className="st st-fragile">{d.programme.filter((p) => p.verification === v).length} {L("notion(s)", "درس")}</span></div>)}
              <div className="row-item"><span>{L("Historique des tests", "سجل الاختبارات")}</span><a className="st st-mastered" href="https://github.com/hamzakadirihassani-cpu/ostad/blob/main/TEST_REPORT.md" target="_blank" rel="noreferrer">{L("Consulter", "عرض")}</a></div>
            </div>
          </>
        )}
        {sec === "Utilisateurs" && <div className="card"><h3>{L("Utilisateurs", "المستخدمون")}</h3>{[[L("Familles inscrites", "عائلات مسجلة"), d.users.families], [L("Nouvelles familles (7 j)", "عائلات جديدة (7 أيام)"), d.users.newFamilies7d], [L("Comptes d'essai sans inscription", "حسابات تجريبية بدون تسجيل"), d.users.demos], [L("Enfants", "الأطفال"), d.users.children], [L("Séances au total", "مجموع الحصص"), d.sessions.total], [L("Exercices (7 j)", "التمارين (7 أيام)"), d.sessions.attempts7d], [L("Taux de réussite (7 j)", "نسبة النجاح (7 أيام)"), d.sessions.attempts7d ? `${Math.round((100 * d.sessions.success7d) / d.sessions.attempts7d)} %` : "—"]].map(([k, v]) => <div key={String(k)} className="row-item"><span>{k}</span><span>{v}</span></div>)}<p className="foot-note">{L("Aucune donnée personnelle d'enfant n'est affichée ici.", "لا تُعرض هنا أي معطيات شخصية للأطفال.")}</p></div>}
        {sec === "Programme" && <div className="card" style={{ overflowX: "auto" }}><h3>{L("Programme — Maroc, primaire, mathématiques", "البرنامج — المغرب، الابتدائي، الرياضيات")}</h3><table className="skills"><thead><tr><th>{L("Notion", "الدرس")}</th><th>{L("Année", "السنة")}</th><th>{L("Chapitre", "المحور")}</th><th>{L("Statut", "الحالة")}</th></tr></thead><tbody>{d.programme.map((p) => <tr key={p.id}><td>{lang === "fr" ? p.title : p.titleAr ?? p.title}</td><td>{p.grade}AP</td><td>{lang === "fr" ? p.chapter : CHAPTER_AR[p.chapter] ?? p.chapter}</td><td className={p.verification === "verified_official" ? "lvl-mastered" : "lvl-fragile"}>{VER[p.verification]}</td></tr>)}</tbody></table><h3 style={{ marginTop: 18 }}>{L("Sources", "المصادر")}</h3>{d.sources.map((s) => <div key={s.id} className="row-item"><span>{s.title} <span className="muted" style={{ fontWeight: 500 }}>— {s.publisher}</span></span>{s.url ? <a className="st" href={s.url} target="_blank" rel="noreferrer">{L("Ouvrir", "فتح")}</a> : <span className="st st-gap">{L("À obtenir", "يجب الحصول عليه")}</span>}</div>)}</div>}
        {sec === "Exercices" && <div className="card"><h3>{L("Générateurs d'exercices", "مولدات التمارين")}</h3><p className="card-sub">{L("Chaque exercice est recalculé par un solveur indépendant avant affichage.", "كل تمرين يعاد حسابه بحلّال مستقل قبل عرضه.")}</p>{d.generators.map((g) => <div key={g} className="row-item"><span>{g}</span><span className="st st-mastered">{d.programme.filter((p) => p.generator === g).map((p) => `${p.grade}AP`).join(", ") || "—"}</span></div>)}</div>}
        {sec === "Professeurs IA" && <div className="card"><h3>{L("Professeurs IA", "الأساتذة الأذكياء")}</h3>{[[L("Fournisseur IA", "مزود الذكاء الاصطناعي"), d.teachers.provider ?? L("aucun (mode déterministe)", "لا شيء (وضع محدد)")], [L("Modèle questions libres", "نموذج الأسئلة الحرة"), d.teachers.chatModel ?? "—"], [L("Modèle lecture de photos", "نموذج قراءة الصور"), d.teachers.visionModel ?? "—"], [L("Voix neuronale", "الصوت العصبي"), d.teachers.voice ? `${d.teachers.voice.model} · ${L("Salma", "سلمى")} : ${d.teachers.voice.voices.salma} · ${L("Amine", "أمين")} : ${d.teachers.voice.voices.amine}` : L("désactivée (voix de l'appareil / Piper)", "معطل (صوت الجهاز / Piper)")]].map(([k, v]) => <div key={k} className="row-item"><span>{k}</span><span className="muted">{v}</span></div>)}</div>}
        {sec === "Abonnements" && <div className="card"><h3>{L("Abonnements", "الاشتراكات")}</h3>{d.plans.length ? d.plans.map((p) => <div key={p.plan} className="row-item"><span>{p.plan === "trial" ? L("Essai 14 jours", "تجربة 14 يوما") : p.plan === "demo" ? L("Essai sans compte", "تجربة بدون حساب") : p.plan}</span><span>{p.n}</span></div>) : <div className="empty">{L("Aucun compte.", "لا توجد حسابات.")}</div>}<p className="foot-note">{L("Paiement non activé : aucune formule payante n'est ouverte.", "الأداء غير مفعل: لا توجد صيغة مؤدى عنها مفتوحة.")}</p></div>}
        {sec === "Coûts et erreurs" && <div className="card" style={{ overflowX: "auto" }}><h3>{L("Coûts IA", "تكاليف الذكاء الاصطناعي")}</h3><p className="card-sub">{d.costs.totals.calls} {L("appels", "طلبات")} · {Number(d.costs.totals.input_tokens)} {L("tokens entrée", "رموز مدخلة")} · {Number(d.costs.totals.output_tokens)} {L("tokens sortie", "رموز مخرجة")} · {usd.toFixed(4)} $ {L("(0 si tarif non renseigné)", "(0 إذا لم يُحدد السعر)")}</p><table className="skills"><thead><tr><th>{L("Tâche", "المهمة")}</th><th>{L("Modèle", "النموذج")}</th><th>{L("Appels", "الطلبات")}</th><th>{L("Coût $", "التكلفة $")}</th><th>{L("Latence moy.", "متوسط التأخر")}</th></tr></thead><tbody>{d.costs.byTask.map((r, i) => <tr key={i}><td>{r.task}</td><td>{r.model}</td><td>{r.calls}</td><td>{Number(r.usd).toFixed(4)}</td><td>{Number(r.avg_ms)} {L("ms", "م.ث")}</td></tr>)}</tbody></table><h3 style={{ marginTop: 18 }}>{L("Erreurs et rejets", "الأخطاء والرفض")}</h3>{d.costs.errors.length ? d.costs.errors.map((e, i) => <div key={i} className="row-item"><span>{e.task} — {e.outcome}</span><span>{e.n}</span></div>) : <div className="empty">{L("Aucune erreur enregistrée.", "لا توجد أخطاء مسجلة.")}</div>}</div>}
      </div>
    </div>
  );
}
