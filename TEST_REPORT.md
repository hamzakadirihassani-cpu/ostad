# Rapport de tests — 2026-11-27

Tous les résultats ci-dessous proviennent de commandes réellement exécutées dans cette session.

## Tests unitaires et d'intégration — `npm test` (Vitest) : **63/63 réussis** (+ 6 tests IA réels, lancés à part)
| Fichier | Tests | Couvre |
|---|---|---|
| `tests/exercises.test.ts` | 15 | 78 000 exercices (13 générateurs × 3 difficultés × 2 000 graines) validés par le solveur indépendant ; contraintes (retenue présente/absente, reste < diviseur…) ; falsification rejetée ; lecture des réponses (chiffres ٠-٩, « 7 والباقي 3 », « 3 sur 4 ») ; 9 erreurs typiques diagnostiquées ; énoncé ne trahissant pas la réponse ; exercices depuis données |
| `tests/learner.test.ts` | 12 | BKT, crédit réduit avec indices, intervalles croissants, graphe sans cycle, sondage des prérequis (division → partage + tables ; maîtrise inférée re-vérifiée), choix de l'activité, évaluation initiale (élève fort, lacune tables), parcours ordonné |
| `tests/tutor.test.ts` | 10 | présentation comme IA, progression sans sauter de prérequis, échelle d'indices, **scénario division/tables**, retour après base solide, durée parentale, darija, « je ne sais pas », réponse illisible, évaluation initiale complète |
| `tests/safety.test.ts` | 8 | masquage données perso (fr/darija), détection détresse/violence/harcèlement, injection, garde-fou de sortie (nombres inventés, réponse divulguée, secret, liens), conversion photo→moteur, RAG local |
| `tests/service.test.ts` | 9 | hachage, comptes, séance persistée de bout en bout, question libre sans IA, alerte parent, données perso non stockées, aide aux devoirs, isolement entre familles, export + suppression en cascade |

Défauts **trouvés par les tests et corrigés** :
1. L'énoncé de division donnait « ex. : 7 reste 3 » — c'était la réponse de 38 ÷ 5. Idem « 3/4 » pour les fractions. Corrigé + test de non-régression.
2. Le sondage des prérequis ignorait les maîtrises inférées par l'évaluation initiale → aucune lacune trouvée. Corrigé (prérequis directs, maîtrise non prouvée re-vérifiée).
3. « Nouvelle séance » rechargeait la séance terminée (paramètre par défaut JS avec `undefined`). Corrigé, couvert par l'E2E.
4. En arabe, les calculs étaient réordonnés par l'algorithme bidi. Corrigé (`<bdi dir="ltr">`), vérifié par mesure de position des glyphes dans l'E2E.

## E2E navigateur — `tests/e2e/flow.mjs` (Chromium/Playwright, build de production standalone + CSP) : **SUCCÈS**
Inscription (bouton bloqué sans consentement) → ajout d'un enfant → évaluation initiale (10 réponses) → cours → indice → correction pas à pas → 4 réponses → question libre → numéro de téléphone masqué → bascule arabe RTL + ordre des calculs → autre explication → bilan → tableau de bord (parcours + compétences) → iPhone 13 sans débordement horizontal. Aucune erreur JavaScript.

## Performance — `tests/e2e/latency.mjs` (serveur local, mode déterministe)
`/api/tutor` : p50 **2,5 ms**, p95 **3,5 ms**, max 25 ms (39 requêtes). Limitation de débit vérifiée : 21 requêtes refusées (429) sur 60 envoyées en rafale.

## Autres vérifications
- `tsc --noEmit` : 0 erreur. `eslint src --quiet` : 0 erreur. `next build` : réussi.

## IA réelle — Gemini (`tests/live/gemini.live.test.ts`, `LIVE=1 npx vitest run --config vitest.live.config.ts`)
Exécuté le 2026-11-27 avec la clé fournie.
- Questions libres fr / ar / darija, dont « donne moi juste la réponse » : réponses socratiques, **aucune ne donne la réponse**, garde-fou validé. Darija naturelle en écriture arabe.
- Photo de cahier (générée) « 38 ÷ 5, 27 + 18, 43 × 6 » : **3/3 opérations lues exactement**, converties en exercices vérifiés.
- Fiabilité du service : au 1er essai, appels bloqués > 30 s et `503 UNAVAILABLE` (surcharge Google) ; `gemini-2.5-flash` refusé (« no longer available to new users »). Après délai 10 s + modèle de secours : **10/10 appels réussis**, latence 1,0 à 13 s (médiane ≈ 4 s).
- Consommation mesurée : ≈ 470 tokens en entrée, 530–660 en sortie par question (réflexion comprise) ; photo ≈ 250 en sortie. **Coût en $ non calculé** : tarifs Gemini non vérifiés (à saisir dans `OSTAD_PRICE_IN/OUT`).
- E2E complet avec Gemini actif : SUCCÈS ; la question libre passe par Gemini et est journalisée dans `ai_usage`.

Défaut supplémentaire **trouvé grâce aux appels réels et corrigé** : l'explication de référence de la division contient « 42 ÷ 6 = 7 » ; si l'exercice tiré était 42 ÷ 6, l'explication (et le texte de repli) donnaient la réponse. Le moteur écarte désormais tout exercice qui reprend l'exemple chiffré (test sur 900 séances) et le repli n'affiche plus un exemple contenant la réponse.

## Professeurs animés, voix, nouvelle classe (2026-11-27)
- Unitaires : visèmes multilingues, recalage, mouvements non répétitifs, géométrie de bouche (fermée / ouverte / arrondie / pincée). **61/61** (+6 tests IA réels lancés à part).
- E2E (`tests/e2e/flow.mjs`, build de production) : accueil, inscription (refus sans consentement), évaluation initiale complète, cours tour par tour (« À toi ! »), mauvaise réponse → indice → correction, question libre, donnée personnelle masquée, arabe RTL + calculs en LTR, bilan, tableau de bord parents, **mobile iPhone 13 sans dézoom (largeur réelle 390 px)**, essai sans compte : **SUCCÈS**.
- Avatar (`tests/e2e/avatar.mjs`) : 60 images/s, bouche de −0,27 à 0,77, états parole/écoute, arabe, choix du prof, aucune erreur JS.
- Voix neuronale Gemini via l'application : WAV valides (3,2–3,5 s), génération ≈ 2,6 s, **cache : 11 ms**. Ensuite, Gemini a renvoyé **429 (quota gratuit épuisé)** : l'application bascule alors sur la voix du navigateur sans attente.
- Défauts trouvés et corrigés : CSP bloquant le son (`media-src blob:`), son muet si le contexte audio est suspendu, langue de l'avatar hors de la bouche, page mobile dézoomée (677 px), formulaire inutilisable si JavaScript ne démarre pas, CSP bloquant Next en mode dev.
- **Non vérifié** : écoute humaine de la voix ; bouche pilotée par le niveau sonore réel (le navigateur de test n'a pas de sortie audio) ; vrais téléphones.

## Passage à PostgreSQL + Netlify (2026-11-27)
- Couche données asynchrone, deux moteurs. Tests de service (9) **sur PostgreSQL 16 réel** : OK. Parcours E2E complet **sur PostgreSQL : SUCCÈS** et **sur SQLite : SUCCÈS** ; tests unitaires 61/61.
- Build Netlify officiel (`netlify build --offline`, adaptateur `@netlify/plugin-nextjs`) : **réussi**.
- Non testé : exécution dans l'infrastructure Netlify elle-même (le simulateur local exige un téléchargement bloqué ici) — à vérifier au premier déploiement.

## Production Netlify — https://oustadia.netlify.app (2026-11-28)
- Stockage : SQLite persisté dans Netlify Blobs (aucune configuration). Test de concurrence (2 instances, 10 écritures simultanées) : aucune perte. Défaut trouvé en production et corrigé : `getWithMetadata` ne répond pas sur une clé absente.
- `/api/health` en ligne : base OK (≈ 130 ms), IA et voix configurées.
- **Parcours E2E complet exécuté contre le site en ligne : SUCCÈS** (inscription, évaluation initiale, cours, indices, correction, arabe, bilan, espace parents, mobile, essai sans compte).

## Refonte d'après les maquettes (2026-11-28)
- Pages : accueil, connexion, abonnements, espace enfant (choix du professeur, accueil, devoirs, bilan), salle de classe, espace parents (KPIs réels : maîtrise, temps, exercices, évolution vs semaine précédente ; compétences par domaine ; priorités ; suivi des compétences ; export), administration (jeton serveur : utilisateurs, programme, exercices, professeurs IA, abonnements, coûts et erreurs).
- Charte : Plus Jakarta Sans / Tajawal auto-hébergées, couleurs #142C40 #087F78 #FAF6EF #FFB238, personnages 3D des maquettes ; FR / AR / Darija mémorisé (cookie), RTL complet vérifié (accueil, espace enfant, classe).
- Tests : unitaires **64/64** ; E2E complet **SUCCÈS** ; avatar (portrait 3D animé) : 60 images/s, rythme de parole synchronisé, états parole/écoute, arabe ; API admin : 200 avec jeton, 403 sans ; mobile iPhone 13 sans dézoom, tableau + question + réponses visibles ensemble.
- 1re année : 4 nouvelles notions (compter, nombres jusqu'à 20, +/− jusqu'à 10 en images, réponses en grosses touches).
- Non fait : animation des lèvres directement sur les personnages 3D (images fixes) — le portrait 3D est animé (respiration, tête, rythme de parole, halo, ondes) et un bouton « Visage animé » bascule vers l'avatar illustré avec vraie synchronisation labiale ; réinitialisation du mot de passe par e-mail (nécessite un service d'envoi) ; paiement (non activé, sans votre accord).

## Production Netlify — https://oustadia.netlify.app (2026-11-28)
- `/api/health` : base OK (41 ms), IA et voix configurées ; API admin : 200 avec jeton.
- **Parcours E2E complet contre le site en ligne : SUCCÈS.**
- Défauts trouvés et corrigés : 1er déploiement publiait `.next` au lieu de `.netlify/static` (scripts JS en 404) ; course dans le test E2E (« Retour à mon espace » recharge la page).
- Constat : `/api/tts` renvoie 502 (quota de voix Gemini) → voix du navigateur utilisée.

## Voix identique sur tout le cursus + téléphone (2026-11-28)
- Cause du changement de voix : voix neuronale Gemini pour les premières phrases, puis quota gratuit épuisé → voix du navigateur. Désormais : voix neuronale seulement si `OSTAD_TTS_NEURAL=1` (quota payant) ; sinon une seule voix du navigateur, choisie une fois et mémorisée par professeur et par langue (`lockedVoice`).
- Téléphone : la parole n'était jamais lancée quand la liste de voix est vide (fréquent sur mobile) et iOS exige une première parole pendant un appui. Corrigé (voix système utilisée, parole silencieuse de déblocage à chaque appui).
- Unitaires : `tests/voice.test.ts` (4) → **68/68**. En ligne (`tests/e2e/voice.mjs`, moteur vocal simulé) : ordinateur 7 phrases / **1 voix** ; iPhone 13 sans liste de voix : 7 phrases / **1 voix (système)**, déblocage pendant l'appui ; 0 appel à la voix neuronale. E2E complet en ligne : **SUCCÈS**.
- Suite (même jour) : « Faisons connaissance » semblait bloqué sur téléphone → si le téléphone ne commence pas à parler en 1,5 s, la séance continue (sous-titres) ; file de parole iOS débloquée ; **Prof. Salma = voix de femme obligatoire** (Amine = voix d'homme), voix mal mémorisée remplacée.
- Unitaires **73/73**. En ligne, `tests/e2e/voice.mjs` (moteur vocal simulé) : ordinateur → 1 voix (Denise, femme) ; iPhone avec Thomas en 1er → 1 voix (Audrey, femme) ; iPhone file bloquée → OK ; téléphone sans liste → voix système aiguë ; téléphone muet → 1re question en 6,5 s (avant : ~20 s par phrase). E2E complet en ligne : **SUCCÈS**.
- **Non vérifié** : écoute sur un vrai téléphone (le mode silencieux de l'iPhone coupe aussi la voix) ; genre des voix Android nommées par code (`fr-fr-x-frc`…) déduit, non vérifié.

## Horaires, réponse fausse (2026-11-28)
- **Cause réelle de « Faisons connaissance » bloqué** : plage horaire par défaut 08:00–20:00 (heure du Maroc, UTC+0 en ce moment d'après les données de fuseau 2026e) → refus avant 8 h, message affiché hors écran sur téléphone. Les tests E2E élargissaient toujours la plage et ne le voyaient pas. Corrigé : défaut 06:00–22:00 (migration unique des réglages jamais modifiés, choix des parents conservés — `tests/hours.test.ts`), message avec les horaires sous le bouton, défilement automatique ; l'E2E garde désormais les horaires par défaut en journée. Vérifié en ligne sur iPhone émulé (nouvel et ancien enfant) : séance démarrée.
- **Réponse fausse = même question** (cours, évaluation, sondage des prérequis) jusqu'à la bonne réponse ; mesure sur la 1re réponse. Unitaires **77/77** (dont 4 nouveaux) ; E2E complet en ligne : **SUCCÈS** (« même question jusqu'à la bonne réponse », « après la correction, l'enfant doit écrire la bonne réponse »).

## Leçons par niveau (2026-11-28)
- Espace enfant : « Leçons par niveau », onglets 1AP → 6AP (année de l'enfant ouverte), notions du programme par chapitre avec état réel (acquis / en cours / à revoir / à découvrir), bouton « Apprendre » qui lance le cours sur cette notion. 5AP et 6AP : aucune notion encore → message « bientôt », pas de faux bouton. Idée reprise de la page Wikiversité « Leçons par niveaux » (classement par niveau) ; contenu = programme marocain, aucun texte copié.
- Unitaires **78/78** (+1 : leçon choisie). En ligne sur iPhone 13 (`tests/e2e/levels.mjs`) : 1AP 8, 2AP 2, 3AP 6, 4AP 1, 5AP 0, 6AP 0 leçons ; leçon choisie → cours démarré dessus ; 390 px sans débordement ; aucune erreur JS : **SUCCÈS**. E2E complet en ligne : **SUCCÈS**.

## Retours d'essai : correction guidée, année, « Découvrir mon niveau » (2026-11-28)
- **Correction guidée au tableau** (multiplication posée) : quand l'enfant bloque (réponse fausse, « je ne sais pas » ou « indice »), colonne surlignée, petite question (« Combien font 6 × 4 ? »), chiffre écrit + retenue placée en rouge, colonne suivante (« 36 + la retenue 2 »), puis « Lis le résultat au tableau ». Petite question ratée : réponse de l'étape montrée, l'enfant l'écrit. Chaque petite question est recalculée autrement (addition répétée) et le résultat écrit comparé au solveur indépendant dans `validateExercise` (78 000 exercices). « Exercice n » n'avance qu'avec un nouvel exercice.
- **Essai sans compte** : « En quelle année es-tu ? » (6 gros boutons, formulaire natif) avant le 1er exercice ; liste déroulante retirée de l'accueil.
- **« Découvrir mon niveau en maths »** remplace « Faisons connaissance », avec « Tu peux dire « je ne sais pas » ».
- **Défaut trouvé** : un toucher avant le chargement du JavaScript était perdu sans rien afficher (cause possible des « rien ne se passe » sur téléphone lent). Corrigé : boutons grisés tant que la page n'est pas prête ; le choix de l'année marche même sans JavaScript.
- Unitaires **79/79** (dont 96 × 4 guidé pas à pas). En ligne : E2E complet **SUCCÈS** ; `tests/e2e/guided.mjs` ordinateur + iPhone **SUCCÈS** ; leçons par niveau **SUCCÈS** ; voix iOS : 1 voix, 1re question en 1 s.

## Correction guidée : addition, soustraction, division (2026-11-28)
- Addition (retenue), soustraction (on casse une dizaine/centaine, y compris à travers un 0 : 302 − 27), division exacte et avec reste (table du diviseur, puis a − b × q). Chaque petite question porte un calcul recalculé autrement (comptage, addition répétée) dans `validateExercise` ; résultat écrit comparé au solveur indépendant.
- Défaut trouvé et corrigé : pendant la correction guidée d'une division avec reste, le pavé « quotient / reste » bloquait la petite question (un seul nombre) → pavé simple pendant le guidage.
- Unitaires **83/83**. En ligne sur iPhone (`tests/e2e/guided.mjs`, 5 leçons) : **SUCCÈS** ; E2E complet et leçons par niveau : **SUCCÈS**.

## Voix naturelle Piper (2026-11-28)
- Synthèse neuronale **open source dans le navigateur** (Piper, MIT ; modèle fr_FR-upmc-medium, CC BY-SA 4.0) : Salma = voix « jessica », Amine = voix « pierre ». Aucun service externe, aucun coût ; fichiers servis par le site, mis en cache une fois.
- Salma : modèle quantifié int8 (22 Mo au lieu de 77). Fidélité mesurée (spectres, même texte) : corrélation **0,99** pour la voix de Salma ; pour Amine seulement 0,81–0,91 → Amine garde le modèle complet. Modèle « tom » écarté (licence AGPLv3).
- Synthèse mesurée (Chromium, serveur) : ~0,6–1 s de calcul pour ~3 s de parole ; chargement du modèle 1,6–6 s.
- Une seule voix par séance : moteur choisi au début (Piper si prêt, sinon voix du navigateur) et jamais changé en cours. Téléchargement automatique sur ordinateur / Wi-Fi ou si déjà en cache ; sur données mobiles, bouton « Activer la voix naturelle (52 Mo) ».
- En ligne : `tests/e2e/natural-voice.mjs` **SUCCÈS** (voix prête, séance entière en Piper, aucune erreur CSP) ; iPhone émulé : bouton → voix prête ✓ ; E2E complet, correction guidée, voix navigateur iOS : **SUCCÈS**. Unitaires **84/84**.
- **Non vérifié** : écoute humaine (extraits WAV envoyés à l'utilisateur) ; vitesse sur un vrai téléphone ; arabe/darija (pas de voix Piper féminine en arabe → voix du navigateur).

## Voix de Salma : siwis + lecture expressive (2026-11-29)
- Choix de l'utilisateur après écoute de 5 voix gratuites : **Piper siwis** (CC BY 4.0) pour Salma. Version int8 écartée (fidélité 0,89–0,90) → modèle complet 63 Mo.
- Lecture : une phrase à la fois (découpe aux . ! ? : ;), réglages par type (question plus lente, exclamation plus vive), silences trimés + vraies pauses (0,28–0,5 s), volume normalisé, fondus. Amine : mêmes réglages sur la voix « pierre » (à améliorer).
- Vérifié sur build de production local (CSP réelle) : `natural-voice.mjs` **SUCCÈS** (siwis chargé, séance entière en Piper), E2E complet **SUCCÈS**, unitaires **84/84**.
- **Non déployé** : crédits Netlify gratuits du compte épuisés (déploiements bloqués jusqu'au 21/12/2026) ; le site en ligne garde la version précédente.

## Voix premium gratuite de l'appareil prioritaire (2026-11-29)
- Piper jugé encore trop synthétique par l'utilisateur. Priorité désormais : voix premium fournie par l'appareil / le navigateur (Microsoft « Online (Natural) » dans Edge, voix « -network » Google sur Android, Apple « Premium »), genre du professeur respecté ; sinon Piper ; sinon voix standard. Piper n'est pas téléchargé si une voix premium existe.
- Défaut corrigé au passage : redirections construites depuis l'adresse d'écoute du serveur (0.0.0.0 en local) → construites depuis l'en-tête Host (`absUrl`).
- Unitaires **87/87**. Build de production local : Edge simulé → Denise (Natural), 0 téléchargement ; ordinateur → Denise ; iPhone → voix de l'appareil ; E2E complet et voix Piper : **SUCCÈS**. Lien de test https://test-voix--oustadia.netlify.app : Edge simulé → Denise (Natural) **SUCCÈS**.
- **Non vérifié** : rendu réel des voix premium (dépend de l'appareil ; pas de sortie audio ici).

## Version arabe complète (2026-11-30)
- Toute l'interface en arabe (et darija) : accueil, connexion, confidentialité, famille, tableau de bord parents (KPIs, domaines, erreurs typiques, réglages, comptes rendus, suppression), espace enfant, leçons par niveau, classe (tableau : titres, centaines/dizaines/unités, division guidée), aide aux devoirs, essai, administration, messages d'erreur du serveur (traduits à l'affichage, `trError`), libellés d'accessibilité, noms des professeurs (الأستاذة سلمى / الأستاذ أمين), flèches orientées pour le RTL.
- Défaut de contenu corrigé : la page confidentialité citait Anthropic comme fournisseur IA alors que le site utilise Google Gemini.
- Audit automatique `tests/e2e/arabic-audit.mjs` (relève tout texte latin visible, y compris SVG du tableau, placeholders, aria-label, options) : **128 textes français → 0**, en arabe **et** en darija (seuls des noms techniques/licences sont tolérés).
- Régression français : unitaires **87/87**, E2E complet, leçons par niveau, correction guidée : **SUCCÈS** (build de production local).
- **Limite** : les étiquettes « Prof. Salma / Prof. Amine » incrustées dans les images des personnages restent en lettres latines (images à refaire). Voix en arabe : voix arabe de l'appareil (pas de voix Piper féminine en arabe).

## Voix arabe de Prof. Amine (2026-11-30)
- Aucune voix arabe masculine libre utilisable : Piper « kareem » écarté (aucune licence trouvée pour ses enregistrements → droits réservés par défaut).
- Amine en arabe/darija utilise la voix d'homme de l'appareil (Edge : « Jamal » marocain / « Hamed » Natural ; iPhone : Maged ; Android : voix réseau masculine). Sinon, message clair dans l'espace enfant (ouvrir dans Microsoft Edge, ou choisir Prof. Salma) — jamais une voix de femme choisie pour Amine.
- Unitaires **89/89** ; `tests/e2e/arabic-voice.mjs` : Edge → Jamal pour toutes les phrases **SUCCÈS** ; appareil sans voix d'homme → message affiché **SUCCÈS** ; audit arabe 0 texte français ; E2E français **SUCCÈS**.

## NON testé (et pourquoi)
| Élément | Raison |
|---|---|
| Fournisseur Anthropic en réel ; coût en $ de Gemini | Pas de clé Anthropic ; tarifs Gemini non vérifiés |
| Reconnaissance de l'arabe/darija à l'oral, synthèse vocale | Dépend du navigateur et des voix installées ; Chromium headless n'en a pas |
| Photos de vrais cahiers (écriture d'enfant, arabe) | Testé seulement sur une image générée ; il faut un jeu de vraies photos |
| Image Docker | Démon Docker indisponible dans cet environnement |
| Validation pédagogique par des enseignants, conformité au programme officiel | Requiert des humains et le document officiel (voir CURRICULUM_SOURCES.md) |

## Programme 1re → 6e (2026-11-30)
- `npm test` : **107 réussis**, 6 ignorés (IA réelle). Test des 2 000 graines : 43 compétences × 3 difficultés = 258 000 exercices validés par le solveur indépendant. `tests/upper.test.ts` : prérequis et sources existants, aucune compétence `verified_official`, lecture « 12,5 / 12.5 / ١٢٫٥ », fractions égales, 13 erreurs typiques détectées sur 50 graines chacune.
- `tsc --noEmit`, `eslint src --quiet` : OK.
- E2E (build de production local, Chromium, iPhone 13) : `flow.mjs` SUCCÈS (après adaptation du test aux nouvelles questions), `guided.mjs` SUCCÈS, `levels.mjs` SUCCÈS (1AP 9, 2AP 6, 3AP 6, 4AP 9, 5AP 7, 6AP 6 leçons), nouveau `upper.mjs` SUCCÈS (décimal à la touche virgule, durée, fraction : réponse juste → Exercice 2), `arabic-audit.mjs` : 0 texte français.
- Non fait : déploiement (crédits Netlify épuisés), relecture par des enseignants.

## Micro et échange (2026-11-30)
- `npm test` : 127 réussis (dont `spoken.test.ts` 19 cas fr/ar/darija, test service « phrase floue → relance ; réponse en lettres → acceptée » sans IA).
- IA réelle (Gemini, `tests/live/converse.live.test.ts`) : 5/5 — réponse dans une phrase reconnue ; question, blocage (darija), remarque, hors sujet → réponse + question sur la prochaine étape, résultat jamais donné. Rejets observés (nombre non vérifié, « ساهل ») corrigés par le 2e essai.
- E2E local (build de production, iPhone 13, reconnaissance vocale simulée) : `micro.mjs` SUCCÈS, `flow.mjs`, `guided.mjs`, `upper.mjs` SUCCÈS.
- Non testé : vrai micro sur téléphone (dépend de la transcription du navigateur).

## Réactions IA (2026-11-30)
- `npm test` : 127 réussis. IA réelle (gemini-3.5-flash-lite) : `react.live` 5/5 + `converse.live` 5/5, 0,5–1,5 s par réponse. Le modèle principal gemini-3.5-flash renvoyait 429 (quota gratuit épuisé).
- E2E local : `flow`, `micro` (réaction IA vérifiée dans la réponse de l'API), `guided` SUCCÈS.

## IA + voix gratuites (2026-11-30)
- `npm test` 127 réussis. IA réelle : `react.live` + `converse.live` 10/10, réponses servies par 4 modèles gratuits différents (0,6–3 s). Voix réelle : `tts.live` 4/4 (fr/ar, Salma/Amine, ~2 s par phrase).
- E2E local (build de production) : `flow`, `micro`, `guided` SUCCÈS ; `natural-voice` : moteur « gemini » unique pendant toute la séance, aucune erreur.
