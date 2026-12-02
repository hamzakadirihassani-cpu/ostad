import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick, tr } from "@/lib/i18n";
import { WhyOstad } from "@/components/WhyOstad";

const ICONS = ["💬", "🎯", "🪜", "👨‍👩‍👧"];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (await currentParentId()) redirect("/famille");
  const lang = await currentLang();
  const t = tr(lang);
  return (
    <main className="wrap">
      <SiteHeader home />
      {error && <p className="err" role="alert" style={{ marginTop: 12 }}>{error === "indisponible" ? pick(lang)("Le service est momentanément indisponible. Réessaie dans un instant.", "الخدمة غير متوفرة مؤقتا. حاول مرة أخرى بعد لحظة.", "الخدمة ما خدامةش دابا. عاود جرب من بعد شوية.") : error}</p>}
      <Link href="/abonnements" className="launch-banner">🎉 {t.plans.launchHome} <span className="launch-banner-cta">{t.plans.launchSee} <span className="go" aria-hidden>▶</span></span></Link>
      <section className="hero">
        <div>
          <span className="tag">★ {t.hero.tag}</span>
          <h1 className="hero-title">{t.hero.t1} <em>{t.hero.t2}</em> {t.hero.t3}</h1>
          <p className="hero-sub">{t.hero.sub}</p>
          <form method="post" action="/api/demo" className="hero-cta">
            <button type="submit" className="btn btn-gold btn-xl">{t.hero.cta} <span className="go" aria-hidden>▶</span></button>
          </form>
          <div className="checks"><span>{t.hero.free}</span><span>{t.hero.noSignup}</span><span>{t.hero.noAds}</span></div>
        </div>
        <div className="hero-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/hero-teachers.webp" alt="Prof. Salma et Prof. Amine, professeurs IA d'Ostad" width={867} height={476} />
        </div>
      </section>

      <section className="features" aria-label={pick(lang)("Points forts", "نقاط القوة")}>
        {t.features.map(([h, p], i) => (
          <div key={h} className="feature"><span className="feature-icon" aria-hidden>{ICONS[i]}</span><div><strong>{h}</strong><span>{p}</span></div></div>
        ))}
      </section>

      <WhyOstad lang={lang} />

      <section id="comment" className="section">
        <h2>{t.how.title}</h2>
        <div className="steps-grid">
          {t.how.steps.map(([h, p], i) => <div key={h} className="step-card"><div className="step-num">{i + 1}</div><h3>{h}</h3><p className="muted">{p}</p></div>)}
        </div>
      </section>

      <section id="professeurs" className="section">
        <h2>{t.teachersSec.title}</h2>
        <div className="teacher-duo">
          {(["salma", "amine"] as const).map((k) => (
            <div key={k} className="card teacher-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/img/${k}.webp`} alt={k === "salma" ? "Prof. Salma" : "Prof. Amine"} width={150} height={180} />
              <div><h3>{pick(lang)(k === "salma" ? "Prof. Salma" : "Prof. Amine", k === "salma" ? "الأستاذة سلمى" : "الأستاذ أمين")} <span className="tag tag-ai">{pick(lang)("IA", "ذكاء اصطناعي")}</span></h3><p className="muted">{t.teachersSec[k]}</p></div>
            </div>
          ))}
        </div>
        <p className="foot-note">{t.teachersSec.note}</p>
      </section>

      <section id="parents" className="section parents-split">
        <div className="card">
          <h2>{t.parentsSec.title}</h2>
          <ul>{t.parentsSec.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/connexion" className="btn btn-teal">{t.parentsSec.cta}</Link>
            <Link href="/abonnements" className="btn">{t.nav.plans}</Link>
          </div>
        </div>
        <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/duo.webp" alt="" style={{ width: "100%", borderRadius: 16 }} width={854} height={473} />
        </div>
      </section>
      <p className="foot-note">© {pick(lang)("Ostad IA", "أستاذ")} · <Link href="/confidentialite">{pick(lang)("Confidentialité", "الخصوصية")}</Link> · <Link href="/abonnements">{t.nav.plans}</Link> · <Link href="/conditions">{pick(lang)("Conditions", "الشروط")}</Link> · <Link href="/mentions-legales">{pick(lang)("Mentions légales", "البيانات القانونية")}</Link></p>
      <p className="foot-note">{pick(lang)("Voix naturelle : Piper (MIT) ; Prof. Salma : voix « siwis » (CC BY 4.0, SIWIS, Université d'Édimbourg) ; Prof. Amine : voix « upmc » Pierre (CC BY-SA 4.0, MaryTTS/UPMC).", "الصوت الطبيعي: Piper (MIT)؛ الأستاذة سلمى: صوت « siwis » (CC BY 4.0، SIWIS، جامعة إدنبرة)؛ الأستاذ أمين: صوت « upmc » Pierre (CC BY-SA 4.0، MaryTTS/UPMC).")}</p>
    </main>
  );
}
