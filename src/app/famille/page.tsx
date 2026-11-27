import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { Brand } from "@/components/Avatar";
import { Family } from "@/components/Family";
import { LogoutButton } from "@/components/ParentDashboard";

export default async function FamillePage() {
  if (!(await currentParentId())) redirect("/");
  return (
    <main className="wrap">
      <nav className="topbar"><Brand /><div style={{ display: "flex", gap: 8 }}><a className="btn" href="/api/parent/export">Exporter mes données</a><LogoutButton /></div></nav>
      <h1>Ma famille</h1>
      <Family />
    </main>
  );
}
