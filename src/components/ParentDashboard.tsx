"use client";
import { useEffect, useState } from "react";
import { pick, trError, type UiLang } from "@/lib/i18n";
import { UPPER_MISCONCEPTIONS } from "@/engine/upper";

type Report = {
  child: { id: string; name: string; grade: number; lang: string };
  bySkill: { id: string; title: { fr: string; ar?: string }; grade: number; chapter: string; level: string; pKnown: number | null; attempts: number; errors: Record<string, number>; nextReview: string | null; verification: string }[];
  sessions: { id: string; mode: string; started_at: string; summary: { total?: number; correct?: number; practiced?: string[]; misconceptions?: string[]; minutes?: number; gaps?: string[] } | null }[];
  minutesWeek: number;
  results: { total: number; correct: number };
  previous: { total: number; correct: number };
  misconceptions: { misconception: string; n: number }[];
  alerts: { id: number; category: string; excerpt: string; at: string; acknowledged: number }[];
  plan: { week: number; sessions: { skills: string[]; focus: string }[] }[] | null;
  recommendations: { skill: string; title: { fr: string; ar?: string }; text: string }[];
  settings: { maxMinutes: number; allowedStart: string; allowedEnd: string; weeklyGoalMinutes: number; aiEnabled: boolean };
  aiAvailable: boolean;
};

type Tx = ReturnType<typeof pick>;
const LVL = (L: Tx): Record<string, string> => ({ mastered: L("Acquis", "متقن"), fragile: L("En cours", "قيد التعلم"), gap: L("À renforcer", "للتقوية"), unknown: L("À découvrir", "جديد") });
const hm = (min: number, L: Tx) => (min < 60 ? `${min} ${L("min", "د")}` : `${Math.floor(min / 60)} ${L("h", "س")} ${String(min % 60).padStart(2, "0")}`);
const MIS = (L: Tx): Record<string, string> => ({
  forgot_carry: L("Oublie la retenue (addition)", "ينسى الاحتفاظ (الجمع)"), smaller_from_larger: L("Soustrait le petit chiffre du grand", "يطرح الرقم الصغير من الكبير"), forgot_borrow: L("Oublie la retenue (soustraction)", "ينسى الاستلاف (الطرح)"),
  added_instead: L("Additionne au lieu de multiplier", "يجمع بدل أن يضرب"), table_slip: L("Erreurs dans les tables", "أخطاء في جداول الضرب"), mul_forgot_carry: L("Oublie la retenue (multiplication)", "ينسى الاحتفاظ (الضرب)"),
  multiplied_instead: L("Multiplie au lieu de diviser", "يضرب بدل أن يقسم"), subtracted_once: L("Confond partage et soustraction", "يخلط بين القسمة والطرح"), table_unknown: L("Ne relie pas division et tables", "لا يربط القسمة بجداول الضرب"),
  remainder_too_big: L("Reste plus grand que le diviseur", "الباقي أكبر من المقسوم عليه"), ignored_remainder: L("Oublie le reste", "ينسى الباقي"), qr_inconsistent: L("Quotient et reste incohérents", "الخارج والباقي غير منسجمين"),
  fraction_inverted: L("Inverse numérateur et dénominateur", "يقلب البسط والمقام"), part_over_rest: L("Compare parts coloriées / non coloriées", "يقارن الأجزاء الملونة بغير الملونة"), compared_units_first: L("Compare les unités avant les dizaines", "يقارن الوحدات قبل العشرات"),
  reversed_positions: L("Confond la position des chiffres", "يخلط بين مواضع الأرقام"), carry_misplaced: L("Retenue mal placée", "الاحتفاظ في غير مكانه"),
  counted_one_group: L("Ne compte qu'un seul groupe", "يعد مجموعة واحدة فقط"), added_instead_sub: L("Ajoute au lieu d'enlever", "يضيف بدل أن ينقص"), gave_removed: L("Donne ce qui est enlevé", "يعطي ما أُزيل"), ignored_removal: L("Oublie d'enlever", "ينسى الإزالة"), counting_slip: L("Erreur de comptage", "خطأ في العد"),
});
const ALERT = (L: Tx): Record<string, string> => ({ self_harm: L("Propos inquiétants (mal-être)", "كلام مقلق (ضيق نفسي)"), abuse: L("Propos évoquant des violences", "كلام يدل على العنف"), bullying: L("Propos évoquant du harcèlement", "كلام يدل على التنمر"), distress: L("Peur ou tristesse exprimée", "تعبير عن خوف أو حزن") });
const CHAPTER: Record<string, string> = { Nombres: "الأعداد", "Opérations": "العمليات", Multiplication: "الضرب", Division: "القسمة", Fractions: "الكسور", Mesures: "القياس", "Géométrie": "الهندسة", "Proportionnalité": "التناسبية", "Nombres décimaux": "الأعداد العشرية" };
const FOCUS: Record<string, string> = { "Remise à niveau": "استدراك", "Nouvelle notion": "درس جديد", Consolidation: "تثبيت", "Entraînement + vérification": "تمرين + تحقق", "Révision de la semaine": "مراجعة الأسبوع" };
const NAMES: Record<string, string> = {};

export function LogoutButton({ className = "btn-outline", lang = "fr" }: { className?: string; lang?: UiLang }) {
  return <button className={className} onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}>{pick(lang)("Déconnexion", "خروج")}</button>;
}

export function ParentDashboard({ childId, lang = "fr" }: { childId: string; lang?: UiLang }) {
  const L = pick(lang);
  const loc = lang === "fr" ? "fr-MA" : "ar-MA";
  const tt = (t: { fr: string; ar?: string }) => (lang === "fr" ? t.fr : t.ar ?? t.fr);
  const [r, setR] = useState<Report | null>(null);
  const [s, setS] = useState<Report["settings"] | null>(null);
  const [saved, setSaved] = useState(false);
  const load = () => fetch(`/api/parent/report?childId=${childId}`).then((x) => x.json()).then((d: Report) => { setR(d); setS(d.settings); d.bySkill.forEach((k) => (NAMES[k.id] = tt(k.title))); });
  useEffect(() => { load(); }, [childId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r || !s) return <p className="muted">{L("Chargement…", "جار التحميل…")}</p>;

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
          <strong>⚠️ {L("À lire avec attention", "يرجى القراءة بانتباه")}</strong>
          <p style={{ margin: "6px 0" }}>{L("Pendant une séance, votre enfant a écrit des mots qui peuvent indiquer une situation difficile. Ostad lui a conseillé de vous en parler. Nous vous recommandons d'en discuter calmement avec lui et, si besoin, de contacter son enseignant ou un professionnel de santé.", "خلال حصة، كتب طفلك كلمات قد تدل على وضعية صعبة. نصحه أستاذ بأن يتحدث إليكم. ننصحكم بمناقشة الأمر معه بهدوء، وعند الحاجة التواصل مع معلمه أو مع مختص في الصحة.")}</p>
          {newAlerts.map((a) => (
            <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
              <span className="tag" style={{ background: "#fde68a", color: "#78350f" }}>{ALERT(L)[a.category] ?? a.category}</span>
              <span className="muted">{new Date(a.at).toLocaleString(loc)} — « {a.excerpt} »</span>
              <button className="btn" onClick={async () => { await fetch("/api/parent/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, alertId: a.id }) }); load(); }}>{L("J'ai pris connaissance", "اطلعت على ذلك")}</button>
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
              <div className="card"><div className="stat-label">{L("Maîtrise", "الإتقان")}</div><div className="stat">{mPct} %</div><div className="muted" style={{ fontSize: 13 }}>{L(`${mastered} notion(s) acquise(s) sur ${own.length}`, `${mastered} من ${own.length} دروس متقنة`)}</div></div>
              <div className="card"><div className="stat-label">{L("Temps de cours", "وقت التعلم")}</div><div className="stat">{hm(r.minutesWeek, L)}</div><div className="bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, (100 * r.minutesWeek) / Math.max(1, s.weeklyGoalMinutes))}%` }} /></div><div className="muted" style={{ fontSize: 13 }}>{L("Objectif", "الهدف")} : {hm(s.weeklyGoalMinutes, L)}</div></div>
              <div className="card"><div className="stat-label">{L("Exercices", "التمارين")}</div><div className="stat">{r.results.total}</div><div className="muted" style={{ fontSize: 13 }}>{L(`${pct} % réussis cette semaine`, `${pct} % ناجحة هذا الأسبوع`)}</div></div>
              <div className="card"><div className="stat-label">{L("Évolution", "التطور")}</div><div className="stat">{evo === null ? "—" : `${evo > 0 ? "+" : ""}${evo} ${L("pts", "نقطة")}`}</div><div className="muted" style={{ fontSize: 13 }}>{evo === null ? L("Disponible après 2 semaines d'activité", "متاح بعد أسبوعين من النشاط") : L("Réussite vs semaine précédente", "النجاح مقارنة بالأسبوع الماضي")}</div></div>
            </div>
            <div className="grid-2">
              <div className="card">
                <h3>{L("Compétences", "الكفايات")}</h3>
                <p className="card-sub">{L("Progression par domaine (estimation de maîtrise)", "التقدم حسب المجال (تقدير الإتقان)")}</p>
                {chapters.map((c) => <div key={c.ch} className="domain"><div style={{ display: "flex", justifyContent: "space-between" }}><span>{lang === "fr" ? c.ch : CHAPTER[c.ch] ?? c.ch}</span><span className="muted">{c.seen ? `${c.v} %` : "—"}</span></div><div className="bar"><span style={{ width: `${c.v}%` }} /></div></div>)}
              </div>
              <div className="card">
                <h3>{L("Recommandations", "توصيات")}</h3>
                <p className="card-sub">{L("Priorités de la semaine", "أولويات الأسبوع")}</p>
                {r.recommendations.length === 0 && <div className="empty">{L("Lancez « Découvrir mon niveau en maths » dans l'espace enfant pour obtenir des priorités.", "شغّلوا « اكتشف مستواي في الرياضيات » في فضاء الطفل للحصول على الأولويات.")}</div>}
                {r.recommendations.map((x, i) => <div key={x.skill} className="row-item"><span>{tt(x.title)}</span><span className={`st ${i === 0 ? "st-gap" : "st-fragile"}`}>{i === 0 ? L("Priorité", "أولوية") : L("À renforcer", "للتقوية")}</span></div>)}
                {r.sessions.length > 0 && <div className="row-item"><span>{L("Compte rendu de la dernière séance", "تقرير آخر حصة")}</span><a className="st st-mastered" href="#comptes-rendus">{L("Disponible", "متوفر")}</a></div>}
                <h3 style={{ marginTop: 18 }}>{L("Difficultés repérées", "صعوبات تم رصدها")}</h3>
                {r.misconceptions.length === 0 ? <p className="muted">{L("Aucune erreur récurrente pour l'instant.", "لا توجد أخطاء متكررة حاليا.")}</p> : <ul>{r.misconceptions.map((m) => <li key={m.misconception}>{MIS(L)[m.misconception] ?? (UPPER_MISCONCEPTIONS[m.misconception] ? L(UPPER_MISCONCEPTIONS[m.misconception].fr, UPPER_MISCONCEPTIONS[m.misconception].ar ?? "") : m.misconception)} <span className="muted">({m.n}×)</span></li>)}</ul>}
              </div>
            </div>
          </>
        );
      })()}

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{L("Réglages", "الإعدادات")}</h3>
          <div style={{ display: "grid", gap: 10 }}>
            <label className="field">{L("Durée maximale d'une séance (minutes)", "المدة القصوى للحصة (بالدقائق)")}<input type="number" min={5} max={90} value={s.maxMinutes} onChange={(e) => setS({ ...s, maxMinutes: Number(e.target.value) })} /></label>
            <div style={{ display: "flex", gap: 10 }}>
              <label className="field" style={{ flex: 1 }}>{L("Autorisé de", "مسموح من")}<input type="time" value={s.allowedStart} onChange={(e) => setS({ ...s, allowedStart: e.target.value })} /></label>
              <label className="field" style={{ flex: 1 }}>{L("à", "إلى")}<input type="time" value={s.allowedEnd} onChange={(e) => setS({ ...s, allowedEnd: e.target.value })} /></label>
            </div>
            <label className="field">{L("Objectif hebdomadaire (minutes)", "الهدف الأسبوعي (بالدقائق)")}<input type="number" min={0} max={600} value={s.weeklyGoalMinutes} onChange={(e) => setS({ ...s, weeklyGoalMinutes: Number(e.target.value) })} /></label>
            <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={s.aiEnabled} onChange={(e) => setS({ ...s, aiEnabled: e.target.checked })} /> {L("Autoriser l'IA générative (questions libres, lecture de photos)", "السماح بالذكاء الاصطناعي التوليدي (الأسئلة الحرة، قراءة الصور)")}{!r.aiAvailable && <span className="muted"> — {L("non configurée sur ce serveur", "غير مفعّل على هذا الخادم")}</span>}</label>
            <button className="btn btn-primary" onClick={save}>{saved ? L("Enregistré ✓", "تم الحفظ ✓") : L("Enregistrer", "حفظ")}</button>
          </div>
        </div>
      </div>

      {r.plan && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{L("Parcours personnalisé", "المسار الشخصي")}</h3>
          <div className="grid-2">{r.plan.map((w) => (
            <div key={w.week}><strong>{L("Semaine", "الأسبوع")} {w.week}</strong><ul style={{ paddingInlineStart: 18 }}>{w.sessions.map((x, i) => <li key={i}>{lang === "fr" ? x.focus : FOCUS[x.focus] ?? x.focus} : {x.skills.map((id) => NAMES[id] ?? id).join(", ")}</li>)}{w.sessions.length === 0 && <li className="muted">{L("Consolidation libre", "تثبيت حر")}</li>}</ul></div>
          ))}</div>
        </div>
      )}

      <div className="card">
        <h3>{L("Suivi des compétences", "تتبع الكفايات")}</h3>
        <p className="card-sub">{L("Mathématiques · statuts calculés à partir des exercices réellement faits", "الرياضيات · حالات محسوبة انطلاقا من التمارين المنجزة فعلا")}</p>
        {r.bySkill.filter((k) => k.grade <= Math.max(r.child.grade, 1) + 1).map((k) => (
          <div key={k.id} className="row-item">
            <span>{tt(k.title)} <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>· {k.grade}AP{k.level === "mastered" && k.nextReview ? ` · ${L("révision le", "مراجعة يوم")} ${new Date(k.nextReview).toLocaleDateString(loc)}` : ""}</span></span>
            <span className={`st st-${k.level}`}>{LVL(L)[k.level]}</span>
          </div>
        ))}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <a className="btn btn-teal" href="/api/parent/export">{L("Exporter le bilan (JSON)", "تصدير الحصيلة (JSON)")}</a>
          <button className="btn" onClick={() => window.print()}>{L("Imprimer", "طباعة")}</button>
        </div>
        <p className="foot-note">{L("Contenus alignés sur le programme marocain d'après des sources secondaires ; l'année exacte de chaque notion reste à confirmer sur le document officiel du ministère.", "محتويات مطابقة للبرنامج المغربي حسب مصادر ثانوية؛ السنة الدقيقة لكل درس تحتاج تأكيدا من الوثيقة الرسمية للوزارة.")}</p>
      </div>

      <div className="card">
        <h3 id="comptes-rendus">{L("Comptes rendus des séances", "تقارير الحصص")}</h3>
        {r.sessions.length === 0 && <p className="muted">{L("Aucune séance.", "لا توجد حصص.")}</p>}
        {r.sessions.map((x) => (
          <p key={x.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
            <strong>{new Date(x.started_at).toLocaleString(loc)}</strong> · {x.mode === "placement" ? L("Découverte du niveau", "اكتشاف المستوى") : L("Cours", "درس")}<br />
            {x.summary ? (
              x.mode === "placement"
                ? <span className="muted">{L("Lacunes repérées", "ثغرات تم رصدها")} : {(x.summary.gaps ?? []).map((id) => NAMES[id] ?? id).join("، ") || L("aucune", "لا شيء")}</span>
                : <span className="muted">{x.summary.correct}/{x.summary.total} {L("réussis", "ناجحة")} · {x.summary.minutes} {L("min", "د")} · {(x.summary.practiced ?? []).map((id) => NAMES[id] ?? id).join(lang === "fr" ? ", " : "، ")}</span>
            ) : <span className="muted">{L("Séance non terminée", "حصة غير مكتملة")}</span>}
          </p>
        ))}
      </div>
    </div>
  );
}

export function DeleteAccount({ lang = "fr" }: { lang?: UiLang }) {
  const L = pick(lang);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="card" style={{ display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0 }}>{L("Supprimer définitivement le compte", "حذف الحساب نهائيا")}</h3>
      <p className="muted" style={{ margin: 0 }}>{L("Toutes les données de la famille seront effacées. Pensez à les exporter avant.", "ستُحذف كل معطيات العائلة. فكروا في تصديرها قبل ذلك.")}</p>
      <label className="field">{L("Mot de passe", "كلمة المرور")}<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      {err && <div className="err">{trError(err, lang)}</div>}
      <button className="btn" style={{ borderColor: "#b91c1c", color: "#b91c1c" }} onClick={async () => {
        if (!confirm(L("Supprimer définitivement toutes les données ?", "حذف كل المعطيات نهائيا؟"))) return;
        const res = await fetch("/api/parent/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
        if (res.ok) window.location.href = "/"; else setErr((await res.json()).error);
      }}>{L("Supprimer", "حذف")}</button>
    </div>
  );
}
