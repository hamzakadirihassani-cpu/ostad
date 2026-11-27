import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId, ownsChild } from "@/lib/auth";
import { Brand } from "@/components/Avatar";
import { ParentDashboard, DeleteAccount, LogoutButton } from "@/components/ParentDashboard";

export default async function ChildDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parentId = await currentParentId();
  if (!parentId) redirect("/");
  const child = await ownsChild(parentId, id);
  if (!child) redirect("/famille");
  return (
    <main className="wrap" style={{ paddingBottom: 48 }}>
      <nav className="topbar"><Brand /><div style={{ display: "flex", gap: 8 }}><Link className="btn" href="/famille">← Famille</Link><LogoutButton /></div></nav>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <h1>Suivi de {String(child.display_name)}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn" href={`/classe/${id}?mode=placement`}>Évaluation initiale</a>
          <a className="btn btn-sun" href={`/classe/${id}`}>Lancer une séance ▶</a>
        </div>
      </div>
      <ParentDashboard childId={id} />
      <div style={{ marginTop: 24 }}><DeleteAccount /></div>
    </main>
  );
}
