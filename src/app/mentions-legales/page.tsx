import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";
import { LEGAL, SITE_URL } from "@/lib/site";

export async function generateMetadata() {
  const L = pick(await currentLang());
  return { title: L("Mentions légales — Ostad", "البيانات القانونية — أستاذ") };
}

export default async function MentionsLegales() {
  const L = pick(await currentLang());
  return (
    <main className="wrap" style={{ maxWidth: 760, lineHeight: 1.7, paddingBottom: 48 }}>
      <SiteHeader section={L("Mentions légales", "البيانات القانونية")} back={{ href: "/", label: L("Accueil", "الرئيسية") }} />
      <h1>{L("Mentions légales", "البيانات القانونية")}</h1>
      <h2>{L("Éditeur du site", "ناشر الموقع")}</h2>
      <p>{LEGAL.owner} — {LEGAL.form}<br />{LEGAL.address}<br />{LEGAL.ids}<br />{L("Contact :", "الاتصال:")} {LEGAL.email}</p>
      <h2>{L("Hébergement", "الاستضافة")}</h2>
      <p>{LEGAL.host}</p>
      <h2>{L("Données personnelles", "المعطيات الشخصية")}</h2>
      <p>{L("Traitement déclaré auprès de la CNDP (loi 09-08) :", "معالجة مصرح بها لدى اللجنة الوطنية لمراقبة حماية المعطيات ذات الطابع الشخصي (القانون 09-08):")} {LEGAL.cndp}. {L("Détails dans la politique de confidentialité.", "التفاصيل في سياسة الخصوصية.")}</p>
      <h2>{L("Intelligence artificielle", "الذكاء الاصطناعي")}</h2>
      <p>{L("Les professeurs d'Ostad sont des intelligences artificielles ; ils se présentent toujours comme tels. Ostad complète l'école et les parents, il ne les remplace pas.", "أساتذة أستاذ ذكاء اصطناعي ويقدمون أنفسهم دائما على هذا الأساس. أستاذ يكمل دور المدرسة والآباء ولا يعوضهم.")}</p>
      <p className="muted">{SITE_URL}</p>
    </main>
  );
}
