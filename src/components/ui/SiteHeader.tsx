import Link from "next/link";
import { cookies } from "next/headers";
import { asLang, LANG_COOKIE, pick, tr, type UiLang } from "@/lib/i18n";
import { LangSwitch } from "./LangSwitch";
import { LogoutButton } from "@/components/ParentDashboard";

export async function currentLang(): Promise<UiLang> {
  return asLang((await cookies()).get(LANG_COOKIE)?.value);
}

export function Logo({ lang = "fr" }: { lang?: UiLang }) {
  return (
    <Link href="/" className="logo" aria-label={pick(lang)("Ostad IA — accueil", "أستاذ — الرئيسية")}>
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden><rect x="4" y="8" width="40" height="34" rx="14" fill="#087F78" /><rect x="9" y="13" width="30" height="24" rx="10" fill="#d9f1ee" /><circle cx="18" cy="23" r="3" fill="#142C40" /><circle cx="30" cy="23" r="3" fill="#142C40" /><rect x="19" y="29" width="10" height="4" rx="2" fill="#142C40" /><line x1="24" y1="8" x2="24" y2="3" stroke="#087F78" strokeWidth="2.5" strokeLinecap="round" /><path d="M24 0.5 l1.4 2.6 2.8.4-2 2 .5 2.8-2.7-1.4-2.7 1.4.5-2.8-2-2 2.8-.4z" fill="#FFB238" /></svg>
      <span>{lang === "fr" ? "Ostad" : "أستاذ"}</span><span className="logo-ia">IA</span>
    </Link>
  );
}

/** Barre de navigation bleu nuit. `section` = titre de l'espace (pages intérieures). */
export async function SiteHeader({ section, home = false, parent = false, back }: { section?: string; home?: boolean; parent?: boolean; back?: { href: string; label: string } }) {
  const lang = await currentLang();
  const t = tr(lang).nav;
  return (
    <header className="site-header">
      <Logo lang={lang} />
      {home ? (
        <nav className="site-nav" aria-label={pick(lang)("Navigation principale", "التنقل الرئيسي")}>
          <a href="#" className="on">{t.home}</a>
          <a href="#comment">{t.how}</a>
          <a href="#professeurs">{t.teachers}</a>
          <a href="#parents">{t.parents}</a>
          <Link href="/abonnements">{t.plans}</Link>
        </nav>
      ) : (
        <span className="site-section">{section}</span>
      )}
      <div className="site-actions">
        <LangSwitch current={lang} />
        {back && <Link href={back.href} className="btn-outline">{back.label}</Link>}
        {home && <Link href="/connexion" className="btn-outline"><span aria-hidden>👥</span> {t.parentSpace}</Link>}
        {parent && <LogoutButton lang={lang} />}
      </div>
    </header>
  );
}
