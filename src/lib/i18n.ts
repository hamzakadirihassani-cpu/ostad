/** Textes de l'interface (FR / arabe / darija). La langue est mémorisée dans le cookie `ostad_lang`. */
export type UiLang = "fr" | "ar" | "darija";
export const LANG_COOKIE = "ostad_lang";
export const isRtl = (l: UiLang) => l !== "fr";
export const asLang = (v: unknown): UiLang => (v === "ar" || v === "darija" ? v : "fr");

const fr = {
  nav: { home: "Accueil", how: "Comment ça marche ?", teachers: "Nos professeurs IA", parents: "Pour les parents", parentSpace: "Espace parents", plans: "Abonnements", logout: "Déconnexion", child: "Espace enfant", classroom: "Salle de classe", login: "Connexion", admin: "Administration" },
  hero: { tag: "Primaire · Maroc · Mathématiques", t1: "Un vrai professeur particulier,", t2: "qui parle, écoute et s'adapte", t3: "à ton enfant.", sub: "Apprends les mathématiques avec un professeur IA conçu pour les élèves du primaire au Maroc. Il explique, pose des questions, t'écoute et t'aide à progresser, à ton rythme.", cta: "Essayer maintenant", free: "Gratuit", noSignup: "Sans inscription", noAds: "Sans publicité", grade: (g: number) => `${g === 1 ? "1re" : `${g}e`} année` },
  features: [
    ["Il parle avec ton enfant", "Une vraie conversation : il pose des questions, écoute et relance."],
    ["Il repère les difficultés", "Il identifie ce qui bloque vraiment et propose des exercices adaptés."],
    ["Il guide pas à pas", "Des explications claires, étape par étape, jusqu'à la bonne réponse."],
    ["Les parents suivent tout", "Les progrès, les points forts, les difficultés et le temps d'apprentissage."],
  ],
  how: { title: "Comment ça marche ?", steps: [["Découvrir son niveau", "Une évaluation bienveillante situe l'enfant, notion par notion."], ["Un cours qui s'adapte", "Le professeur explique, pose la question, attend, relance et corrige pas à pas."], ["Des révisions au bon moment", "Les notions reviennent juste avant d'être oubliées."]] },
  teachersSec: { title: "Nos professeurs IA", salma: "Douce et encourageante", amine: "Dynamique et patient", note: "Ce sont des intelligences artificielles : elles ne remplacent ni l'enseignant ni les parents." },
  parentsSec: { title: "Pour les parents", points: ["Progression par notion, à partir des exercices réellement faits", "Temps d'apprentissage, horaires autorisés, durée des séances", "Alertes si l'enfant exprime une difficulté personnelle", "Export et suppression des données à tout moment"], cta: "Créer un compte famille" },
  child: { hello: (n: string) => `Bonjour, ${n} !`, gradeLine: (g: number) => `${g === 1 ? "1re" : `${g}e`} année du primaire · Ton parcours, à ton rythme`, ready: "Prêt à apprendre ?", resume: (s: string) => `Reprends ta dernière séance : ${s}`, firstTime: "Commence par faire connaissance avec ton professeur.", continue: "Continuer mon cours", start: "Commencer", progress: "Mes progrès", maths: "Mathématiques", lesson: "Cours particulier", lessonD: "Apprendre avec ton professeur", homework: "Aide aux devoirs", homeworkD: "Comprendre sans copier", placement: "Évaluation", placementD: "Trouver ton point de départ", change: "Changer de professeur", choose: "Choisis ton professeur", chooseSub: "Deux styles, un même objectif : comprendre et progresser.", pick: "Choisir ce professeur", chosen: "Professeur choisi ✓", mastered: (a: number, b: number) => `${a} notion${a > 1 ? "s" : ""} acquise${a > 1 ? "s" : ""} sur ${b}` },
  done: { title: "Bravo, séance terminée !", sub: "Tu as fait des progrès. Voici ce que tu as appris.", bilan: "Ton bilan", ok: "Exercices réussis", next: "La prochaine étape", nextSub: "On continue à consolider tes acquis.", back: "Retour à mon espace", review: "Revoir les exercices", status: { mastered: "Acquis", fragile: "En cours", gap: "À revoir", unknown: "À découvrir" } },
  auth: { title: "Compte famille", sub: "Créer un espace sécurisé pour suivre chaque enfant.", welcome: "Bienvenue sur Ostad IA", welcomeSub: "Le soutien scolaire à la maison.", create: "Créer un compte", login: "Se connecter", email: "E-mail du parent", password: "Mot de passe (10 caractères min.)", isParent: "Je suis le parent ou le tuteur légal des enfants que j'inscris.", consent: "J'accepte le traitement des données de mes enfants décrit dans la politique de confidentialité : prénom ou surnom, année scolaire, résultats d'apprentissage. Aucune publicité, aucune revente.", submitCreate: "Créer mon compte", submitLogin: "Se connecter", forgot: "Mot de passe oublié : la réinitialisation par e-mail n'est pas encore disponible. Créez un nouveau compte ou contactez le support." },
  plans: { title: "Choisissez votre formule", sub: "Des offres adaptées à chaque famille.", discovery: "Découverte", free: "Gratuit", d: ["Essai de cours", "Découverte du professeur", "Accès sans inscription"], single: "Essentiel", premium: "Premium", family: "Famille Premium", popular: "Le plus complet", launchBadge: "Offre de lancement", launch: "1re année à 590 DH au lieu de 790 DH", launchOld: "790 DH", launchNew: "590 DH", launchPer: "la 1re année scolaire", launchHome: "Offre de lancement : l'Essentiel à 590 DH la 1re année au lieu de 790 DH", launchSee: "Voir les offres", tbd: "Tarif à définir", priceS: "99 DH", priceP: "199 DH", priceF: "349 DH", perMonth: "/ mois", yearS: "ou 790 DH l'année scolaire (10 mois, 2 mois offerts)", yearP: "ou 1 590 DH l'année scolaire (10 mois, 2 mois offerts)", yearF: "ou 2 790 DH l'année scolaire (10 mois, 2 mois offerts)", s: ["Un enfant", "Jusqu'à 20 séances de 30 min par mois", "Professeur IA et voix naturelle", "Parcours personnalisé, suivi parental"], p: ["Un enfant", "Jusqu'à 20 séances de 30 min par mois", "La meilleure IA pour expliquer et dialoguer", "La voix la plus naturelle, en français et en arabe", "Parcours personnalisé, bilans détaillés"], f: ["Jusqu'à 3 enfants", "Jusqu'à 40 séances par mois, partagées", "Tout le contenu Premium", "Un parcours et un bilan par enfant", "Gestion des horaires par enfant"], choose: "Essayer gratuitement", soon: "Paiement bientôt disponible", trial: "Créer un compte (essai 14 jours)", note: "Le paiement en ligne ouvre bientôt : aucun paiement n'est demandé pour l'instant. Offre de lancement réservée aux premiers abonnés." },
};
type Dict = typeof fr;

const ar: Dict = {
  nav: { home: "الرئيسية", how: "كيف يعمل؟", teachers: "أساتذتنا", parents: "للآباء", parentSpace: "فضاء الآباء", plans: "الاشتراكات", logout: "خروج", child: "فضاء الطفل", classroom: "القسم", login: "الدخول", admin: "الإدارة" },
  hero: { tag: "الابتدائي · المغرب · الرياضيات", t1: "أستاذ خصوصي حقيقي،", t2: "يتكلم ويستمع ويتكيف", t3: "مع طفلك.", sub: "تعلم الرياضيات مع أستاذ ذكاء اصطناعي مصمم لتلاميذ الابتدائي في المغرب. يشرح، يطرح الأسئلة، يستمع إليك ويساعدك على التقدم بإيقاعك.", cta: "جرب الآن", free: "مجاني", noSignup: "بدون تسجيل", noAds: "بدون إشهار", grade: (g: number) => `السنة ${["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة"][g]}` },
  features: [
    ["يتحدث مع طفلك", "محادثة حقيقية: يطرح الأسئلة ويستمع ويشجع."],
    ["يكتشف الصعوبات", "يحدد ما يعيق التعلم فعلا ويقترح تمارين مناسبة."],
    ["يرشد خطوة بخطوة", "شروح واضحة خطوة بخطوة حتى الجواب الصحيح."],
    ["الآباء يتابعون كل شيء", "التقدم ونقاط القوة والصعوبات ووقت التعلم."],
  ],
  how: { title: "كيف يعمل؟", steps: [["اكتشاف المستوى", "تقييم لطيف يحدد مستوى الطفل في كل درس."], ["درس يتكيف", "يشرح الأستاذ ويطرح السؤال وينتظر ويصحح خطوة بخطوة."], ["مراجعة في الوقت المناسب", "تعود الدروس قبل أن تنسى."]] },
  teachersSec: { title: "أساتذتنا", salma: "لطيفة ومشجعة", amine: "نشيط وصبور", note: "إنهم ذكاء اصطناعي: لا يعوضون المعلم ولا الآباء." },
  parentsSec: { title: "للآباء", points: ["التقدم في كل درس حسب التمارين المنجزة فعلا", "وقت التعلم والأوقات المسموح بها ومدة الحصص", "تنبيهات إذا عبر الطفل عن صعوبة شخصية", "تصدير البيانات أو حذفها في أي وقت"], cta: "إنشاء حساب عائلي" },
  child: { hello: (n: string) => `مرحبا، ${n}!`, gradeLine: (g: number) => `السنة ${g} ابتدائي · مسارك بإيقاعك`, ready: "مستعد للتعلم؟", resume: (s: string) => `تابع حصتك الأخيرة: ${s}`, firstTime: "ابدأ بالتعرف على أستاذك.", continue: "تابع درسي", start: "ابدأ", progress: "تقدمي", maths: "الرياضيات", lesson: "درس خصوصي", lessonD: "تعلم مع أستاذك", homework: "مساعدة في الواجبات", homeworkD: "افهم دون نقل", placement: "التقييم", placementD: "اعرف من أين تبدأ", change: "تغيير الأستاذ", choose: "اختر أستاذك", chooseSub: "أسلوبان وهدف واحد: الفهم والتقدم.", pick: "اختر هذا الأستاذ", chosen: "تم الاختيار ✓", mastered: (a: number, b: number) => `${a} من ${b} دروس متقنة` },
  done: { title: "أحسنت، انتهت الحصة!", sub: "لقد تقدمت. إليك ما تعلمته.", bilan: "حصيلتك", ok: "تمارين ناجحة", next: "الخطوة التالية", nextSub: "نواصل تثبيت مكتسباتك.", back: "العودة إلى فضائي", review: "مراجعة التمارين", status: { mastered: "مكتسب", fragile: "قيد التعلم", gap: "للمراجعة", unknown: "للاكتشاف" } },
  auth: { title: "الحساب العائلي", sub: "فضاء آمن لمتابعة كل طفل.", welcome: "مرحبا بك في أستاذ", welcomeSub: "الدعم المدرسي في البيت.", create: "إنشاء حساب", login: "تسجيل الدخول", email: "البريد الإلكتروني للولي", password: "كلمة المرور (10 أحرف على الأقل)", isParent: "أنا الأب أو الأم أو الولي القانوني للأطفال الذين أسجلهم.", consent: "أوافق على معالجة بيانات أطفالي الموصوفة في سياسة الخصوصية: الاسم أو اللقب، السنة الدراسية، نتائج التعلم. بدون إشهار وبدون بيع.", submitCreate: "إنشاء حسابي", submitLogin: "دخول", forgot: "نسيت كلمة المرور: الاسترجاع عبر البريد غير متوفر بعد." },
  plans: { title: "اختر صيغتك", sub: "عروض تناسب كل عائلة.", discovery: "اكتشاف", free: "مجاني", d: ["حصة تجريبية", "التعرف على الأستاذ", "بدون تسجيل"], single: "الأساسي", premium: "بريميوم", family: "بريميوم العائلة", popular: "الأكثر اكتمالا", launchBadge: "عرض الإطلاق", launch: "السنة الأولى بـ 590 درهم بدل 790 درهم", launchOld: "790 درهم", launchNew: "590 درهم", launchPer: "للسنة الدراسية الأولى", launchHome: "عرض الإطلاق: الصيغة الأساسية بـ 590 درهم للسنة الأولى بدل 790 درهم", launchSee: "شاهد العروض", tbd: "السعر سيحدد لاحقا", priceS: "99 درهم", priceP: "199 درهم", priceF: "349 درهم", perMonth: "/ شهريا", yearS: "أو 790 درهم للسنة الدراسية (10 أشهر، شهران مجانا)", yearP: "أو 1590 درهم للسنة الدراسية (10 أشهر، شهران مجانا)", yearF: "أو 2790 درهم للسنة الدراسية (10 أشهر، شهران مجانا)", s: ["طفل واحد", "حتى 20 حصة من 30 دقيقة شهريا", "أستاذ ذكاء اصطناعي بصوت طبيعي", "مسار شخصي ومتابعة الآباء"], p: ["طفل واحد", "حتى 20 حصة من 30 دقيقة شهريا", "أفضل ذكاء اصطناعي للشرح والحوار", "الصوت الأكثر طبيعية بالفرنسية والعربية", "مسار شخصي وحصيلة مفصلة"], f: ["حتى 3 أطفال", "حتى 40 حصة شهريا مشتركة", "كل محتوى بريميوم", "مسار وحصيلة لكل طفل", "تدبير الأوقات لكل طفل"], choose: "جرب مجانا", soon: "الأداء قريبا", trial: "إنشاء حساب (تجربة 14 يوما)", note: "الأداء عبر الإنترنت سيفتح قريبا: لا يطلب أي أداء حاليا. عرض الإطلاق مخصص لأول المشتركين." },
};

const darija: Dict = {
  ...ar,
  hero: { ...ar.hero, t1: "أستاذ خصوصي بصح،", t2: "كيهضر، كيسمع وكيتأقلم", t3: "مع ولدك.", sub: "تعلم الرياضيات مع أستاذ ذكاء اصطناعي مصاوب لتلاميذ الابتدائي فالمغرب. كيشرح، كيسول، كيسمع ليك وكيعاونك تتقدم على حساب الوقت ديالك.", cta: "جرب دابا", noSignup: "بلا تسجيل", noAds: "بلا إشهار" },
  child: { ...ar.child, hello: (n: string) => `السلام، ${n}!`, ready: "واجد تتعلم؟", resume: (s: string) => `كمل الحصة اللخرة ديالك: ${s}`, continue: "كمل الدرس ديالي", start: "بدا", progress: "التقدم ديالي", choose: "ختار الأستاذ ديالك", pick: "ختار هاد الأستاذ" },
  done: { ...ar.done, title: "برافو، سالات الحصة!", sub: "تقدمتي. هادشي اللي تعلمتي.", back: "رجع للفضاء ديالي" },
};

export const DICT: Record<UiLang, Dict> = { fr, ar, darija };
export const tr = (l: UiLang) => DICT[l];

/** Texte dans la langue choisie : `L("fr", "ar", "darija?")` (darija = arabe si non fourni). */
export const pick = (l: UiLang) => (fr: string, ar: string, da?: string) => (l === "fr" ? fr : l === "darija" ? da ?? ar : ar);

/** Messages d'erreur du serveur (en français) traduits à l'affichage. */
const ERR_AR: [RegExp, string | ((...m: string[]) => string)][] = [
  [/^Ce n'est pas l'heure prévue par tes parents pour travailler \(de (\S+) à (\S+)\)/, (_, a, b) => `ليس هذا هو الوقت الذي حدده والداك للعمل (من ${a} إلى ${b}). اطلب منهما تغيير التوقيت في فضاء الآباء.`],
  [/^Trop de tentatives, réessayez dans 15 minutes/, "محاولات كثيرة، أعد المحاولة بعد 15 دقيقة"],
  [/^Trop de tentatives/, "محاولات كثيرة"],
  [/^Cochez les deux cases/, "ضع علامة في الخانتين (الولي/الوصي القانوني والموافقة)."],
  [/^Le consentement parental/, "موافقة الولي والتأكيد على أنك الولي أو الوصي القانوني مطلوبان."],
  [/^Identifiants incorrects/, "معلومات الدخول غير صحيحة"],
  [/^Mot de passe incorrect/, "كلمة المرور غير صحيحة"],
  [/^E-mail invalide/, "بريد إلكتروني غير صالح"],
  [/^Mot de passe : 10 caractères minimum/, "كلمة المرور: 10 أحرف على الأقل"],
  [/^Compte déjà existant/, "الحساب موجود مسبقا"],
  [/^Non connecté/, "غير متصل، يرجى تسجيل الدخول"],
  [/^Accès refusé/, "الولوج مرفوض"],
  [/^Enfant manquant/, "الطفل غير محدد"],
  [/^Prénom ou surnom requis/, "الاسم الشخصي أو اللقب مطلوب"],
  [/^Année invalide/, "سنة غير صالحة"],
  [/^6 enfants maximum/, "6 أطفال على الأكثر لكل عائلة"],
  [/^Doucement/, "على مهلك 🙂 خذ وقتك للتفكير."],
  [/^Action inconnue/, "عملية غير معروفة"],
  [/^La lecture de photo nécessite/, "قراءة الصورة تتطلب تفعيل الذكاء الاصطناعي. اكتب التمرين بيدك."],
  [/^L'IA est désactivée par tes parents/, "الذكاء الاصطناعي معطل من طرف والديك. اكتب التمرين بيدك."],
  [/^Quota IA du jour atteint/, "تم بلوغ حصة الذكاء الاصطناعي لهذا اليوم. اكتب التمرين بيدك."],
  [/^Trop de photos/, "صور كثيرة لهذا اليوم"],
  [/^Photo manquante/, "الصورة غير موجودة"],
  [/^Photo trop lourde/, "الصورة ثقيلة جدا (4 ميغا كحد أقصى)"],
  [/^Format accepté/, "الصيغ المقبولة: JPEG وPNG وWebP"],
  [/^Connexion perdue/, "انقطع الاتصال. حاول مجددا."],
  [/^La reconnaissance vocale/, "التعرف على الصوت غير متاح في هذا المتصفح."],
  [/^Je n'arrive pas à lire la photo/, "لم أستطع قراءة الصورة. أعد التقاطها مستوية وبإضاءة جيدة، أو اكتب التمرين."],
  [/^Jeton administrateur invalide/, "رمز المسؤول غير صالح"],
  [/^Administration désactivée/, "الإدارة غير مفعلة على هذا الخادم."],
  [/^Erreur/, "خطأ"],
];
export function trError(msg: string | null | undefined, l: UiLang): string | null {
  if (!msg) return msg ?? null;
  if (l === "fr") return msg;
  for (const [re, ar] of ERR_AR) { const m = msg.match(re); if (m) return typeof ar === "string" ? ar : ar(...m); }
  return msg;
}
