import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { tr } from "@/lib/i18n";

const ICONS = ["💬", "🎯", "🪜", "👨‍👩‍👧"];

export default async function Home() {
  if (await currentParentId()) redirect("/famille");
  const lang = await currentLang();
  const t = tr(lang);
  return (
    <main className="wrap">
      <SiteHeader home />
      <section className="hero">
        <div>
          <span className="tag">★ {t.hero.tag}</span>
          <h1 className="hero-title">{t.hero.t1} <em>{t.hero.t2}</em> {t.hero.t3}</h1>
          <p className="hero-sub">{t.hero.sub}</p>
          <form method="post" action="/api/demo" className="hero-cta">
            <button type="submit" className="btn btn-gold btn-xl">{t.hero.cta} ▶</button>
          </form>
          <div className="checks"><span>{t.hero.free}</span><span>{t.hero.noSignup}</span><span>{t.hero.noAds}</span></div>
        </div>
        <div className="hero-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/hero-teachers.webp" alt="Prof. Salma et Prof. Amine, professeurs IA d'Ostad" width={867} height={476} />
        </div>
      </section>

      <section className="features" aria-label="Points forts">
        {t.features.map(([h, p], i) => (
          <div key={h} className="feature"><span className="feature-icon" aria-hidden>{ICONS[i]}</span><div><strong>{h}</strong><span>{p}</span></div></div>
        ))}
      </section>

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
              <div><h3>{k === "salma" ? "Prof. Salma" : "Prof. Amine"} <span className="tag tag-ai">IA</span></h3><p className="muted">{t.teachersSec[k]}</p></div>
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
      <p className="foot-note">© Ostad IA · <Link href="/confidentialite">Confidentialité</Link> · <Link href="/abonnements">{t.nav.plans}</Link></p>
      <p className="foot-note">Voix naturelle : Piper (MIT) ; Prof. Salma : voix « siwis » (CC BY 4.0, SIWIS, Université d&apos;Édimbourg) ; Prof. Amine : voix « upmc » Pierre (CC BY-SA 4.0, MaryTTS/UPMC).</p>
    </main>
  );
}
