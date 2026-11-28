import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId, ownsChild } from "@/lib/auth";
import { ParentDashboard, DeleteAccount } from "@/components/ParentDashboard";
import { SiteHeader } from "@/components/ui/SiteHeader";

export default async function ChildDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parentId = await currentParentId();
  if (!parentId) redirect("/connexion");
  const child = await ownsChild(parentId, id);
  if (!child) redirect("/famille");
  const g = Number(child.grade);
  return (
    <main className="wrap">
      <SiteHeader section="Espace parents" parent back={{ href: "/famille", label: "Famille" }} />
      <div className="dash-head">
        <div>
          <h1>Tableau de bord parental</h1>
          <p className="page-sub">{String(child.display_name)} · {g === 1 ? "1re" : `${g}e`} année · Cette semaine</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn btn-gold" href={`/classe/${id}`}>Ouvrir l&apos;espace enfant ▶</Link>
        </div>
      </div>
      <ParentDashboard childId={id} />
      <div style={{ marginTop: 24 }}><DeleteAccount /></div>
    </main>
  );
}
