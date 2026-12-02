import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";
import { LEGAL } from "@/lib/site";

export async function generateMetadata() {
  const L = pick(await currentLang());
  return { title: L("Conditions d'utilisation et de vente — Ostad", "شروط الاستعمال والبيع — أستاذ") };
}

export default async function Conditions() {
  const L = pick(await currentLang());
  const s: [string, string, string, string][] = [
    ["Objet", "الموضوع", "Ostad est un service de soutien scolaire en mathématiques pour le primaire, avec un professeur virtuel (intelligence artificielle).", "أستاذ خدمة للدعم المدرسي في الرياضيات للتعليم الابتدائي، مع أستاذ افتراضي (ذكاء اصطناعي)."],
    ["Compte", "الحساب", "Le compte est créé par un parent ou tuteur légal, qui inscrit ses enfants et reste responsable de leur usage. Les identifiants sont personnels.", "ينشئ الحساب أحد الوالدين أو الولي القانوني، الذي يسجل أطفاله ويبقى مسؤولا عن استعمالهم. معرفات الدخول شخصية."],
    ["Offres et prix", "العروض والأسعار", "Les offres et les prix (en dirhams, TTC) sont ceux affichés sur la page Abonnements au moment de la souscription. L'offre de lancement est réservée aux premiers abonnés.", "العروض والأسعار (بالدرهم، شاملة للضرائب) هي المعروضة في صفحة الاشتراكات عند الاشتراك. عرض الإطلاق مخصص لأول المشتركين."],
    ["Essai et résiliation", "التجربة والإلغاء", "Un essai gratuit de 14 jours est proposé. L'abonnement mensuel est résiliable à tout moment depuis l'espace parents ; il prend fin à la fin de la période payée.", "تُقترح تجربة مجانية لمدة 14 يوما. يمكن إلغاء الاشتراك الشهري في أي وقت من فضاء الآباء، وينتهي في نهاية المدة المؤدى عنها."],
    ["Usage raisonnable", "الاستعمال المعقول", "Chaque offre comprend un nombre de séances par mois indiqué sur la page Abonnements.", "يتضمن كل عرض عددا من الحصص في الشهر مبينا في صفحة الاشتراكات."],
    ["Limites", "الحدود", "Ostad complète l'école et les parents, il ne les remplace pas. Le contenu est construit d'après le programme marocain ; il peut comporter des imperfections, que nous corrigeons dès qu'elles nous sont signalées.", "أستاذ يكمل دور المدرسة والآباء ولا يعوضهم. المحتوى مبني على المنهاج المغربي وقد يتضمن نقائص نصححها فور إخبارنا بها."],
    ["Données", "المعطيات", "Le traitement des données est décrit dans la politique de confidentialité. Le parent peut exporter ou supprimer toutes les données à tout moment.", "معالجة المعطيات موصوفة في سياسة الخصوصية. يمكن للولي تصدير أو حذف كل المعطيات في أي وقت."],
    ["Droit applicable", "القانون المطبق", "Droit marocain, notamment la loi 31-08 sur la protection du consommateur et la loi 09-08 sur les données personnelles.", "القانون المغربي، لا سيما القانون 31-08 المتعلق بحماية المستهلك والقانون 09-08 المتعلق بالمعطيات الشخصية."],
  ];
  return (
    <main className="wrap" style={{ maxWidth: 760, lineHeight: 1.7, paddingBottom: 48 }}>
      <SiteHeader section={L("Conditions", "الشروط")} back={{ href: "/", label: L("Accueil", "الرئيسية") }} />
      <h1>{L("Conditions d'utilisation et de vente (projet)", "شروط الاستعمال والبيع (مشروع)")}</h1>
      <p className="muted">{L("Version 2026-12-02 — à faire valider par un juriste avant l'ouverture du paiement.", "نسخة 02-12-2026 — يجب أن يصادق عليها قانوني قبل فتح الأداء.")}</p>
      {s.map(([fr, ar, tf, ta]) => (<section key={fr}><h2>{L(fr, ar)}</h2><p>{L(tf, ta)}</p></section>))}
      <h2>{L("Contact", "الاتصال")}</h2>
      <p>{LEGAL.email}</p>
    </main>
  );
}
