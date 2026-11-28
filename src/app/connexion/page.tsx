import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { tr } from "@/lib/i18n";

export const metadata = { title: "Connexion — Ostad IA" };

export default async function Connexion() {
  if (await currentParentId()) redirect("/famille");
  const lang = await currentLang();
  const t = tr(lang);
  return (
    <main className="wrap">
      <SiteHeader section={t.nav.login} back={{ href: "/", label: t.nav.home }} />
      <h1>{t.auth.title}</h1>
      <p className="page-sub">{t.auth.sub}</p>
      <div className="auth-grid">
        <div className="card auth-art">
          <h3>{t.auth.welcome}</h3>
          <p className="muted">{t.auth.welcomeSub}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/duo.webp" alt="Prof. Salma et Prof. Amine" width={854} height={473} />
          <form method="post" action="/api/demo" style={{ marginTop: 14 }}><button className="btn btn-block">{t.hero.cta} — {t.hero.noSignup.toLowerCase()} ▶</button></form>
        </div>
        <AuthForm lang={lang} />
      </div>
      <p className="foot-note">Consentement explicite requis. Mots de passe chiffrés (scrypt). Aucune publicité, aucune revente de données.</p>
    </main>
  );
}
