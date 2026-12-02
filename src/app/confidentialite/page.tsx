import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { pick } from "@/lib/i18n";

export async function generateMetadata() {
  const L = pick(await currentLang());
  return { title: L("Confidentialité — Ostad", "الخصوصية — أستاذ") };
}

export default async function Privacy() {
  const L = pick(await currentLang());
  return (
    <main className="wrap" style={{ maxWidth: 760, lineHeight: 1.7, paddingBottom: 48 }}>
      <SiteHeader section={L("Confidentialité", "الخصوصية")} back={{ href: "/", label: L("Accueil", "الرئيسية") }} />
      <h1>{L("Politique de confidentialité (projet)", "سياسة الخصوصية (مشروع)")}</h1>
      <p className="muted">{L("Version 2026-12-02 — document à faire valider par un juriste avant commercialisation (loi marocaine 09-08, CNDP).", "نسخة 02-12-2026 — وثيقة يجب أن يصادق عليها قانوني قبل التسويق (القانون المغربي 09-08، اللجنة الوطنية لمراقبة حماية المعطيات ذات الطابع الشخصي).")}</p>
      <h2>{L("Ce que nous collectons", "ما نجمعه")}</h2>
      <ul>
        <li>{L("Parent : e-mail, mot de passe (haché), date et version du consentement.", "الولي: البريد الإلكتروني، كلمة المرور (مشفرة)، تاريخ الموافقة ونسختها.")}</li>
        <li>{L("Enfant : prénom ou surnom, année scolaire, langue préférée, résultats et erreurs d'apprentissage, durée des séances.", "الطفل: الاسم الشخصي أو اللقب، السنة الدراسية، اللغة المفضلة، النتائج وأخطاء التعلم، مدة الحصص.")}</li>
        <li>{L("Nous ne demandons ni nom de famille, ni date de naissance, ni photo, ni localisation de l'enfant. Les numéros de téléphone, adresses ou e-mails écrits par l'enfant sont masqués avant tout stockage.", "لا نطلب الاسم العائلي ولا تاريخ الميلاد ولا صورة الطفل ولا موقعه. أرقام الهاتف والعناوين والبريد الإلكتروني التي يكتبها الطفل تُخفى قبل أي حفظ.")}</li>
        <li>{L("Photos de devoirs : analysées puis immédiatement oubliées (non conservées).", "صور الواجبات: تُحلَّل ثم تُحذف فورا (لا تُحفظ).")}</li>
      </ul>
      <h2>{L("Ce que nous ne faisons jamais", "ما لا نفعله أبدا")}</h2>
      <ul>
        <li>{L("Publicité, ciblage, revente de données.", "الإشهار، الاستهداف، بيع المعطيات.")}</li>
        <li>{L("Mécanismes addictifs (séries à ne pas casser, notifications culpabilisantes, récompenses aléatoires).", "آليات الإدمان (سلاسل يجب عدم قطعها، إشعارات مُذنِّبة، مكافآت عشوائية).")}</li>
        <li>{L("Utiliser nous-mêmes les conversations des enfants pour entraîner des modèles d'IA.", "استعمالنا لمحادثات الأطفال لتدريب نماذج الذكاء الاصطناعي.")}</li>
      </ul>
      <h2>{L("Intelligence artificielle", "الذكاء الاصطناعي")}</h2>
      <p>{L("Les calculs, les corrections et les explications de référence sont produits par un moteur pédagogique vérifié. Une IA générative (fournisseur : Google Gemini) est utilisée, si vous l'autorisez, pour dialoguer avec l'enfant (comprendre ses réponses et ses questions, l'encourager), répondre aux questions libres et lire des photos d'exercices. Les messages envoyés sont filtrés : les données personnelles écrites par l'enfant (téléphone, e-mail, adresse, nom complet) sont masquées avant l'envoi. Vous pouvez désactiver l'IA dans les réglages de chaque enfant.", "الحسابات والتصحيحات والشروح المرجعية ينتجها محرك تربوي مُتحقَّق منه. يُستعمل ذكاء اصطناعي توليدي (المزود: Google Gemini)، إذا سمحتم بذلك، للحوار مع الطفل (فهم أجوبته وأسئلته وتشجيعه)، والإجابة عن الأسئلة الحرة وقراءة صور التمارين. الرسائل المرسلة تُصفّى: المعطيات الشخصية التي يكتبها الطفل (الهاتف، البريد، العنوان، الاسم الكامل) تُخفى قبل الإرسال. يمكنكم إيقاف الذكاء الاصطناعي في إعدادات كل طفل.")}</p>
      <p>{L("Voix des professeurs : les phrases du professeur (jamais celles de l'enfant) sont transformées en voix par Google Gemini, ou, à défaut, par la voix de votre appareil.", "صوت الأساتذة: جمل الأستاذ (وليس جمل الطفل أبدا) تُحوَّل إلى صوت بواسطة Google Gemini، أو بصوت جهازكم عند تعذر ذلك.")}</p>
      <p>{L("Important pendant la phase de test : nous utilisons pour l'instant l'offre gratuite de Google Gemini, dont les conditions permettent à Google d'utiliser les contenus envoyés pour améliorer ses produits. Avant l'ouverture commerciale, nous passerons à l'offre payante, dont les contenus ne sont pas utilisés à cette fin.", "مهم خلال مرحلة التجربة: نستعمل حاليا العرض المجاني لـ Google Gemini، الذي تسمح شروطه لـ Google باستعمال المحتويات المرسلة لتحسين منتجاتها. قبل الافتتاح التجاري سننتقل إلى العرض المؤدى عنه، الذي لا تُستعمل محتوياته لهذا الغرض.")}</p>
      <h2>{L("Vos droits", "حقوقكم")}</h2>
      <p>{L("Export complet (JSON) et suppression définitive depuis l'espace parents, à tout moment.", "تصدير كامل (JSON) وحذف نهائي من فضاء الآباء، في أي وقت.")}</p>
      <h2>{L("Situations préoccupantes", "حالات مقلقة")}</h2>
      <p>{L("Si un enfant écrit des mots évoquant un danger (violence, mal-être), Ostad lui répond par un message fixe l'invitant à parler à un adulte de confiance et une alerte apparaît dans l'espace parents. Ostad n'est pas un service d'urgence.", "إذا كتب الطفل كلمات تدل على خطر (عنف، ضيق نفسي)، يجيبه أستاذ برسالة ثابتة تدعوه إلى التحدث مع شخص بالغ يثق به، ويظهر تنبيه في فضاء الآباء. أستاذ ليس خدمة استعجالية.")}</p>
    </main>
  );
}
