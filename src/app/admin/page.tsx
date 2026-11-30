import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { AdminPanel } from "@/components/AdminPanel";
import { pick } from "@/lib/i18n";

export async function generateMetadata() { return { title: pick(await currentLang())("Administration — Ostad IA", "الإدارة — أستاذ"), robots: { index: false } }; }

export default async function AdminPage() {
  const lang = await currentLang();
  const L = pick(lang);
  return (
    <main className="wrap">
      <SiteHeader section={L("Administrateur", "المسؤول")} back={{ href: "/", label: L("Accueil", "الرئيسية") }} />
      <h1>{L("Administration", "الإدارة")}</h1>
      <p className="page-sub">{L("Piloter la qualité, les contenus et les coûts.", "قيادة الجودة والمحتويات والتكاليف.")}</p>
      <AdminPanel lang={lang} />
      <p className="foot-note">{L("Accès administrateur strictement séparé des comptes famille (jeton serveur, jamais stocké durablement dans le navigateur).", "ولوج المسؤول منفصل تماما عن حسابات العائلات (رمز في الخادم، لا يُحفظ بشكل دائم في المتصفح).")}</p>
    </main>
  );
}
