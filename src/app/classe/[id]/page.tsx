import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { currentParentId, ownsChild } from "@/lib/auth";
import { Classroom } from "@/components/Classroom";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { childReport } from "@/lib/service";
import { LANG_COOKIE } from "@/lib/i18n";

export default async function ClassePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string; annee?: string }> }) {
  const { id } = await params;
  const { mode, annee } = await searchParams;
  const parentId = await currentParentId();
  if (!parentId) redirect("/");
  const child = await ownsChild(parentId, id);
  if (!child) redirect("/famille");
  const cookieLang = (await cookies()).get(LANG_COOKIE)?.value;
  const raw = cookieLang ?? String(child.lang);
  const lang = (["fr", "ar", "darija"].includes(raw) ? raw : "fr") as "fr" | "ar" | "darija";
  // Données réelles pour l'espace enfant : dernière notion travaillée et notions acquises.
  const grade = Number(child.grade);
  const rep = await childReport(id);
  const own = rep.bySkill.filter((k) => k.grade <= grade);
  const lastPracticed = (rep.sessions.find((s) => (s.summary as { practiced?: string[] } | null)?.practiced?.length)?.summary as { practiced?: string[] } | undefined)?.practiced?.at(-1);
  const last = lastPracticed ? rep.bySkill.find((k) => k.id === lastPracticed) : undefined;
  const skills = rep.bySkill.map((k) => ({ id: k.id, title: { fr: k.title.fr, ar: k.title.ar ?? k.title.fr }, grade: k.grade, chapter: k.chapter, level: k.level }));
  const home = { skills, grade, lastSkill: last ? (lang === "fr" ? last.title.fr : last.title.ar ?? last.title.fr) : null, mastered: own.filter((k) => k.level === "mastered").length, total: own.length };
  return (
    <main className="wrap">
      <SiteHeader section={lang === "fr" ? "Espace enfant" : "فضاء الطفل"} back={{ href: `/famille/${id}`, label: lang === "fr" ? "Parents" : "الآباء" }} />
      <Classroom childId={id} childName={String(child.display_name)} initialLang={lang} initialMode={mode === "placement" ? "placement" : mode === "homework" ? "homework" : "lesson"} home={home} askGrade={annee === "choisir"} />
    </main>
  );
}
