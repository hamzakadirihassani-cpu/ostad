import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId, ownsChild } from "@/lib/auth";
import { ParentDashboard, DeleteAccount } from "@/components/ParentDashboard";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";

export default async function ChildDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parentId = await currentParentId();
  if (!parentId) redirect("/connexion");
  const child = await ownsChild(parentId, id);
  if (!child) redirect("/famille");
  const g = Number(child.grade);
  const lang = await currentLang();
  const L = pick(lang);
  return (
    <main className="wrap">
      <SiteHeader section={L("Espace parents", "فضاء الآباء")} parent back={{ href: "/famille", label: L("Famille", "العائلة") }} />
      <div className="dash-head">
        <div>
          <h1>{L("Tableau de bord parental", "لوحة تتبع الولي")}</h1>
          <p className="page-sub">{String(child.display_name)} · {L(`${g === 1 ? "1re" : `${g}e`} année`, `السنة ${g}`)} · {L("Cette semaine", "هذا الأسبوع")}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn btn-gold" href={`/classe/${id}`}>{L("Ouvrir l'espace enfant", "فتح فضاء الطفل")} <span className="go" aria-hidden>▶</span></Link>
        </div>
      </div>
      <ParentDashboard childId={id} lang={lang} />
      <div style={{ marginTop: 24 }}><DeleteAccount lang={lang} /></div>
    </main>
  );
}
