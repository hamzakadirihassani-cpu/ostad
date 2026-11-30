import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { Family } from "@/components/Family";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";

export default async function FamillePage() {
  if (!(await currentParentId())) redirect("/connexion");
  const lang = await currentLang();
  const L = pick(lang);
  return (
    <main className="wrap">
      <SiteHeader section={L("Espace parents", "فضاء الآباء")} parent />
      <div className="dash-head">
        <div><h1>{L("Ma famille", "عائلتي")}</h1><p className="page-sub">{L("Un espace par enfant, un seul compte parent.", "فضاء لكل طفل، وحساب واحد للولي.")}</p></div>
        <a className="btn" href="/api/parent/export">{L("Exporter mes données", "تصدير معطياتي")}</a>
      </div>
      <Family lang={lang} />
    </main>
  );
}
