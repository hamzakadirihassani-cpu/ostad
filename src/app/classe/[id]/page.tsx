import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParentId, ownsChild } from "@/lib/auth";
import { Brand } from "@/components/Avatar";
import { Classroom } from "@/components/Classroom";

export default async function ClassePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string }> }) {
  const { id } = await params;
  const { mode } = await searchParams;
  const parentId = await currentParentId();
  if (!parentId) redirect("/");
  const child = await ownsChild(parentId, id);
  if (!child) redirect("/famille");
  const lang = (["fr", "ar", "darija"].includes(String(child.lang)) ? child.lang : "fr") as "fr" | "ar" | "darija";
  return (
    <main className="wrap">
      <nav className="topbar"><Brand /><Link className="btn btn-ghost" href="/famille">← Parents</Link></nav>
      <Classroom childId={id} childName={String(child.display_name)} initialLang={lang} initialMode={mode === "placement" ? "placement" : mode === "homework" ? "homework" : "lesson"} />
    </main>
  );
}
