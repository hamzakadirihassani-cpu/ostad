import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { Family } from "@/components/Family";
import { SiteHeader } from "@/components/ui/SiteHeader";

export default async function FamillePage() {
  if (!(await currentParentId())) redirect("/connexion");
  return (
    <main className="wrap">
      <SiteHeader section="Espace parents" parent />
      <div className="dash-head">
        <div><h1>Ma famille</h1><p className="page-sub">Un espace par enfant, un seul compte parent.</p></div>
        <a className="btn" href="/api/parent/export">Exporter mes données</a>
      </div>
      <Family />
    </main>
  );
}
