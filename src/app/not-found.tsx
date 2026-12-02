import Link from "next/link";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";

export default async function NotFound() {
  const L = pick(await currentLang());
  return (
    <main className="wrap" style={{ textAlign: "center", paddingBottom: 48 }}>
      <SiteHeader home />
      <h1 style={{ marginTop: 40 }}>{L("Page introuvable", "الصفحة غير موجودة", "الصفحة ما كايناش")}</h1>
      <p className="muted">{L("Cette page n'existe pas ou a été déplacée.", "هذه الصفحة غير موجودة أو تم نقلها.", "هاد الصفحة ما كايناش ولا تبدلات.")}</p>
      <Link href="/" className="btn btn-gold">{L("Retour à l'accueil", "العودة إلى الرئيسية", "رجع للرئيسية")}</Link>
    </main>
  );
}
