import { pick, type UiLang } from "@/lib/i18n";

/** Ce qu'Ostad apporte de plus : 8 atouts réels (tous en service) + comparaison avec les solutions habituelles. */
export function WhyOstad({ lang, compare = true }: { lang: UiLang; compare?: boolean }) {
  const L = pick(lang);
  const points: [string, string, string][] = [
    ["👩‍🏫", L("Un vrai professeur, en tête-à-tête", "أستاذ حقيقي، وجها لوجه", "أستاذ بصح، وجها لوجه"), L("Pas des vidéos à regarder : le professeur explique, pose des questions, écoute la réponse et s'adapte à ton enfant.", "ليست فيديوهات للمشاهدة: الأستاذ يشرح ويسأل ويستمع إلى الجواب ويتكيف مع طفلك.", "ماشي فيديوهات تتفرج فيهم: الأستاذ كيشرح، كيسول، كيسمع الجواب وكيتأقلم مع ولدك.")],
    ["🎙️", L("Il parle et il écoute", "يتكلم ويستمع", "كيهضر وكيسمع"), L("Voix naturelle et micro : l'enfant répond à l'oral, même avec ses mots (« je crois que c'est vingt-trois »).", "صوت طبيعي وميكروفون: الطفل يجيب شفويا، حتى بكلماته الخاصة.", "صوت طبيعي وميكرو: الدري كيجاوب بالهضرة، حتى بالكلمات ديالو.")],
    ["🇲🇦", L("Français, arabe et darija", "الفرنسية والعربية والدارجة", "الفرنسية والعربية والدارجة"), L("Toute la plateforme existe dans les trois langues ; l'enfant peut changer à tout moment.", "المنصة كاملة باللغات الثلاث، ويمكن للطفل التغيير في أي وقت.", "المنصة كاملة بثلاث لغات، والدري يقدر يبدل وقتما بغا.")],
    ["🔍", L("Il trouve l'erreur exacte", "يجد الخطأ بالضبط", "كيلقى الغلط بالضبط"), L("55 erreurs typiques reconnues (retenue oubliée, aire et périmètre confondus…) ; si une base manque, il y revient d'abord.", "يتعرف على 55 خطأ شائعا (نسيان الاحتفاظ، الخلط بين المساحة والمحيط…)؛ وإذا نقص أساس يعود إليه أولا.", "كيعرف 55 غلطة معروفة؛ وإلا كان شي أساس ناقص كيرجع ليه اللول.")],
    ["🧑‍🏫", L("Il guide, il ne donne pas la réponse", "يوجه ولا يعطي الجواب", "كيوجه وما كيعطيش الجواب"), L("Correction pas à pas au tableau, colonne par colonne : l'enfant trouve lui-même, et reste sur l'exercice jusqu'à le réussir.", "تصحيح خطوة بخطوة على السبورة، عمودا بعد عمود: الطفل يجد الجواب بنفسه ويبقى على التمرين حتى ينجح.", "تصحيح خطوة بخطوة فالسبورة: الدري كيلقى الجواب بوحدو وكيبقى فالتمرين حتى ينجح.")],
    ["📚", L("Tout le primaire, de la 1re à la 6e", "كل الابتدائي من الأولى إلى السادسة", "كاع الابتدائي من الأولى للسادسة"), L("43 notions de mathématiques construites d'après le programme marocain de 2021 : nombres, opérations, fractions, décimaux, mesures, géométrie.", "43 درسا في الرياضيات مبنية على المنهاج المغربي لسنة 2021: الأعداد، العمليات، الكسور، الأعداد العشرية، القياس، الهندسة.", "43 درس فالرياضيات مبنيين على المنهاج المغربي ديال 2021.")],
    ["✅", L("Zéro exercice faux", "لا تمرين خاطئ", "حتى تمرين غالط"), L("Chaque exercice est calculé deux fois, par deux méthodes différentes, avant d'être montré à l'enfant.", "كل تمرين يحسب مرتين بطريقتين مختلفتين قبل أن يعرض على الطفل.", "كل تمرين كيتحسب جوج مرات بجوج طرق قبل ما يتعرض على الدري.")],
    ["👨‍👩‍👧", L("Les parents gardent la main", "الآباء يحتفظون بالمراقبة", "الواليدين كيبقاو متحكمين"), L("Progrès, erreurs récurrentes, durée et horaires des séances. Aucune publicité, données minimales, l'IA se présente toujours comme une IA.", "التقدم، الأخطاء المتكررة، مدة الحصص وأوقاتها. بدون إشهار، بيانات قليلة، والذكاء الاصطناعي يقدم نفسه دائما على أنه ذكاء اصطناعي.", "التقدم، الغلطات اللي كيعاودها، الوقت ديال الحصص. بلا إشهار، وبيانات قليلة.")],
  ];
  const rows: [string, string, string, string][] = [
    [L("Prix", "السعر", "الثمن"), L("199 DH/mois (Premium), soit environ 20 DH de l'heure", "199 درهم شهريا (بريميوم)، أي حوالي 20 درهما للساعة", "199 درهم فالشهر، يعني تقريبا 20 درهم للساعة"), L("100 à 240 DH de l'heure", "من 100 إلى 240 درهما للساعة", "من 100 حتى 240 درهم للساعة"), L("Abonnement, sans échange personnel", "اشتراك بدون تواصل شخصي", "اشتراك بلا تواصل شخصي")],
    [L("Disponible", "التوفر", "متوفر"), L("À toute heure, dans les horaires fixés par les parents", "في أي وقت، ضمن الأوقات التي يحددها الآباء", "فأي وقت، فالأوقات اللي حددو الواليدين"), L("Sur rendez-vous", "بموعد", "بموعد"), L("À toute heure", "في أي وقت", "فأي وقت")],
    [L("En tête-à-tête", "وجها لوجه", "وجها لوجه"), "✓", "✓", "—"],
    [L("Trouve l'erreur précise de l'enfant", "يجد خطأ الطفل بالضبط", "كيلقى غلطة الدري بالضبط"), "✓", L("Selon le professeur", "حسب الأستاذ", "على حساب الأستاذ"), "—"],
    [L("Français, arabe, darija", "الفرنسية والعربية والدارجة", "الفرنسية والعربية والدارجة"), "✓", L("Selon le professeur", "حسب الأستاذ", "على حساب الأستاذ"), L("Souvent une seule langue", "غالبا لغة واحدة", "غالبا لغة وحدة")],
    [L("Suivi détaillé pour les parents", "متابعة مفصلة للآباء", "تتبع مفصل للواليدين"), "✓", L("Oral, ponctuel", "شفهي ومتقطع", "بالهضرة، من حين لآخر"), L("Variable", "متفاوت", "على حساب")],
  ];
  return (
    <section id="pourquoi" className="section why-ostad">
      <h2>{L("Ce qu'Ostad apporte de plus", "ما يميز أستاذ", "شنو كيزيد أستاذ")}</h2>
      <div className="why-grid">
        {points.map(([icon, h, p]) => (
          <div key={h} className="feature"><span className="feature-icon" aria-hidden>{icon}</span><div><strong>{h}</strong><span>{p}</span></div></div>
        ))}
      </div>
      {compare && (
        <div className="card why-compare">
          <h3>{L("Comparé aux solutions habituelles", "مقارنة بالحلول المعتادة", "مقارنة مع الحلول المعروفة")}</h3>
          <div className="table-scroll">
            <table className="compare">
              <thead><tr><th></th><th className="us">{L("Ostad", "أستاذ")}</th><th>{L("Cours particulier", "درس خصوصي", "درس خصوصي")}</th><th>{L("Vidéos de cours en ligne", "فيديوهات دروس على الإنترنت", "فيديوهات ديال الدروس")}</th></tr></thead>
              <tbody>{rows.map(([k, a, b, c]) => <tr key={k}><th scope="row">{k}</th><td className="us">{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="foot-note">{L("Prix des cours particuliers de maths au Maroc : tarifs publiés sur superprof.ma (novembre 2026). Séance Ostad : 30 minutes, 20 séances par mois au plus.", "أسعار الدروس الخصوصية في الرياضيات بالمغرب: حسب الأسعار المنشورة على موقع سوبربروف (نونبر 2026). حصة أستاذ: 30 دقيقة، و20 حصة شهريا كحد أقصى.", "أثمنة الدروس الخصوصية: حسب موقع سوبربروف (نونبر 2026). حصة أستاذ: 30 دقيقة، و20 حصة فالشهر على الأكثر.")}</p>
        </div>
      )}
    </section>
  );
}
