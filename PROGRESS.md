# Avancement

## 2026-11-27 — Session 1
**Fonctionne (testé)** : moteur pédagogique complet Maths 1re–4e (13 compétences, centré 3e), classe virtuelle (tableau SVG animé + dessin, voix navigateur avec interruption, indices, autre explication, fr/ar/darija, RTL), évaluation initiale + parcours, aide aux devoirs (saisie), espace parents multi-enfants, sécurité enfants, export/suppression, suivi des coûts IA. 54 tests + E2E verts.

**Écrit mais non testé en réel** : appels LLM (questions libres, lecture de photo) — pas de clé.

**Blocages (intervention humaine)** :
1. Programme officiel MEN 2021 à fournir (aucune compétence `verified_official`).
2. Clé API pour mesurer qualité et coûts IA réels.
3. Enseignants pour la validation pédagogique et des textes darija.

**Prochaine étape conseillée** : Jalon 2 (ROADMAP.md).

## 2026-11-27 — Session 1 (suite)
- Code publié : https://github.com/hamzakadirihassani-cpu/ostad
- Fournisseur **Gemini** ajouté (REST, sans dépendance) à côté d'Anthropic ; testé en réel (voir TEST_REPORT.md) : qualité bonne, service parfois surchargé → délai 10 s + modèle de secours + repli déterministe.
- Défaut corrigé : l'explication pouvait contenir la réponse de l'exercice tiré.
- Clé : stockée seulement dans `.env.local` (ignoré par Git). La clé a été collée dans la conversation : **à révoquer et remplacer**.
- Reste : tarifs Gemini à renseigner, vraies photos de cahiers, validation enseignants, programme officiel.

- Avatars réalistes animés en temps réel (Prof. Amine, Prof. Salma) : WebGL, lèvres synchronisées, regard, clignements, tête, états écoute/réflexion/parole ; 0 coût serveur. Testés (voir TEST_REPORT.md).

## 2026-11-27 — Refonte « vrai cours »
- Avatars photo abandonnés (effet inquiétant) → professeurs illustrés animés.
- Voix neuronale Gemini avec cache + repli voix navigateur « Natural ».
- Classe tour par tour, réponses par gros boutons, mobile sur un seul écran, accueil enfant et page d'accueil refaits, essai sans compte.
- Limite réelle : quota gratuit de la voix Gemini très faible (429 après quelques phrases) → activer la facturation Google AI pour une voix naturelle permanente.

## 2026-11-27 — Netlify
- Base PostgreSQL (Netlify DB / Neon) en production, SQLite en local ; `netlify.toml` ; build Netlify vérifié.
- Message d'accueil du professeur neutre (Salma / Amine).

## 2026-11-28 — En ligne
- Site public : https://oustadia.netlify.app — stockage Netlify Blobs (passer à PostgreSQL en ajoutant DATABASE_URL si le trafic augmente).

## 2026-11-28 — Refonte maquettes
- Toutes les pages refaites selon le PDF de maquettes ; textes FR/AR/Darija ; espace parents avec statistiques réelles ; administration ; abonnements (paiement non activé).
- Restent hors périmètre sans accord/service : paiement, e-mail de réinitialisation, lèvres sur les personnages 3D.

## 2026-11-28 — Nouveau site Netlify
- Refonte en ligne : https://oustadia.netlify.app (nouveau compte Netlify ; l'ancien site oustadia.netlify.app reste sur l'ancienne version, crédits épuisés).
- Déploiement : `netlify build --offline` puis `netlify deploy --prod --no-build --dir .netlify/static` (publier `.netlify/static`, pas `.next`).
- Protection « membres de l'équipe » désactivée pour rendre le site public.
- Voix : une seule voix sur tout le cursus (verrouillée et mémorisée) ; son réparé sur téléphone. Voix neuronale Gemini réservée à un quota payant (`OSTAD_TTS_NEURAL=1`).
- Plage horaire par défaut 06:00–22:00 (bloquait le matin) ; réponse fausse : on reste sur la même question jusqu'à la bonne réponse.
- « Leçons par niveau » (1AP→6AP) dans l'espace enfant. **Manque de contenu** : 5AP et 6AP vides, 2AP et 4AP très partiels → priorité du prochain jalon (programme officiel MEN à fournir).
- Correction guidée au tableau (multiplication posée), année demandée dans l'essai, « Découvrir mon niveau en maths ». À étendre : guidage pour l'addition/soustraction posées et la division.
- Correction guidée étendue à l'addition, la soustraction et la division.
- Voix naturelle Piper (français) dans le navigateur, gratuite ; fichiers recréés par `scripts/fetch-voice.sh` (non versionnés). Arabe/darija : voix du navigateur.

## 2026-11-29 — Lien
- Le site de l'ancien compte avait disparu (404 sur oustadia.netlify.app). Le site actuel a été renommé « oustadia » : https://oustadia.netlify.app ; https://oustadia-ma.netlify.app redirige (301) vers lui. E2E complet + voix naturelle sur le lien rétabli : SUCCÈS.
- Salma : voix siwis + lecture expressive (prêt, testé en local). **Déploiement bloqué** : crédits Netlify épuisés jusqu'au 21/12/2026 (trop de déploiements). Voix masculine à améliorer.
- Version arabe complète de la plateforme (audit automatique : 0 texte français en arabe et darija). Reste : images des personnages avec étiquettes latines.

## 2026-11-30 — Programme complet 1re → 6e
- 43 compétences de maths (17 → 43), toutes les années remplies : 1AP 9, 2AP 6, 3AP 6, 4AP 9, 5AP 7, 6AP 6. Nouveaux domaines : mesures, géométrie (périmètre, aires, volume, angles), proportionnalité (unité, pourcentage, vitesse), décimaux, fractions (+, ×), PGCD/PPCM, premiers.
- Moteur : module `engine/upper.ts` (26 générateurs, solveurs indépendants, 33 erreurs typiques) ; réponse « décimale » (touche virgule) ; fractions égales acceptées (2/4 = 1/2).
- Correction guidée : le bon résultat final donné directement est accepté.
- Placement par année revu d'après les compétences de fin d'année (pp. 289–291) : nombres jusqu'à 999 et tables en 2AP.
- Toujours `aligned_secondary` : pages lues dans un résumé du document ; PDF officiel non téléchargeable d'ici.
- Dossier Ministère (Claude Docs) : couverture par année, fiabilité, pédagogie, protection, écarts, demandes.
- Prix : toujours en attente (stash « proposition-prix »).

## 2026-11-30 — Micro et échange avec l'enfant
- Réponses dites au micro : nombres en lettres fr/ar/darija (« vingt-trois », « ثلاثة وعشرون », « تلاتة وعشرين », « sept reste deux », « douze virgule cinq ») et réponse dans une phrase (« je crois que c'est… ») → `engine/spoken.ts`.
- Phrase libre pendant un exercice : l'IA reçoit tout le fil de la séance (24 derniers échanges), reconnaît une réponse ou répond puis ramène l'enfant à la prochaine petite étape, sans donner le résultat (`converseWithChild`, filtre + 2e essai si rejet). Sans IA : relance par l'indice suivant.
- Ton : professeur enthousiaste qui félicite l'effort, variantes d'encouragements, séries (3 et 5 de suite), « ça sert dans la vraie vie » après une notion maîtrisée ; jamais « facile », pas de goûts personnels de l'IA.
- En ligne : aucune clé IA dans Netlify → l'échange y fonctionne en mode sans IA (décision à prendre, voir la réponse au client).

## 2026-11-30 — Réactions écrites par l'IA (fin de l'effet « préenregistré »)
- Chaque réaction à une réponse (juste, fausse, série, petite question guidée) est écrite par l'IA à partir du verdict du moteur, de l'erreur détectée et du fil de la séance ; les indices et corrections restent ceux du moteur (vérifiés). Repli sur la phrase fixe si l'IA échoue, tarde (> 6 s) ou est refusée par le filtre.
- « Explique autrement » : nouvelle explication écrite par l'IA, ancrée sur la leçon.
- Causes trouvées de l'effet « préenregistré » : quota gratuit Gemini (5 requêtes/minute par modèle pour toute la plateforme) et filtre de sécurité Google au plus strict qui bloquait des félicitations anodines → seuil « moyen » + attente automatique après un 429.
- Limite : avec l'offre gratuite, 1 à 2 enfants à la fois au maximum. Pour un vrai usage : offre payante Gemini (décision du client).

## 2026-11-30 — IA et voix naturelle, en gratuit
- IA : rotation entre 4 modèles Gemini gratuits (quotas séparés : gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-flash-lite-latest, gemini-3-flash-preview) ; modèle saturé (429), surchargé (503) ou retiré (404) sauté automatiquement.
- Voix : voix neuronale Gemini activée en gratuit (4 modèles TTS, même nom de voix : Kore pour Salma, Puck pour Amine — français et arabe, voix d'homme en arabe comprise). Si tous les quotas sont épuisés, bascule UNE fois vers la voix de secours pour le reste de la séance (pas d'alternance). `OSTAD_TTS_NEURAL=0` la coupe.
- Limite : quotas gratuits (par minute et par jour, non publiés pour la voix) → suffisant pour des tests et quelques élèves, pas pour un lancement.
- Test e2e `flow.mjs` corrigé : la nuit n'était pas détectée (« 22 h » → NaN).

## 2026-11-30 — Démarrage, lecture en arabe, encouragements pendant l'évaluation
- Voix : les maths sont lues en mots avant la synthèse (`lib/voice/speech.ts`) — fr : virgule, cm², %, DH, h/min, carré ; ar : ضرب، قسمة على، زائد، ناقص، على (fractions)، فاصلة، ساعة/دقيقة، سم²، في المئة. Lecture neuronale légèrement accélérée (×1,1).
- Introduction raccourcie (salut) : 1re question en ~24 s au lieu de ~29 s (local, avec lecture complète de la leçon).
- Évaluation de niveau : fini le « Merci ! Question suivante » sec — encouragements variés, et réaction écrite par l'IA qui ne dit jamais si c'est juste ou faux.
- Quota gratuit de la voix mesuré : **10 phrases par jour et par modèle** (429 « per day », attente ~9 h). Les quotas épuisés sont enregistrés en base (table `quotas`, partagée entre instances) ; `/api/tts` répond « indisponible » quand tous les modèles sont épuisés → la séance démarre directement sur la voix de secours (pas de changement de voix en cours de séance).

## 2026-11-30 — Prix validés + « Ce qu'Ostad apporte de plus »
- Prix validés par le client : Découverte (gratuit), Essentiel 99 DH/mois ou 790 DH/an (offre de lancement : 590 DH la 1re année), Premium 199 DH/mois ou 1 590 DH/an, Famille Premium 349 DH/mois ou 2 790 DH/an (3 enfants, 40 séances partagées). Paiement en ligne pas encore ouvert.
- Nouvelle section « Ce qu'Ostad apporte de plus » (accueil + abonnements) : 8 atouts réellement en service + comparaison avec cours particulier (100–240 DH/h, superprof.ma) et vidéos en ligne. Aucun concurrent nommé.
- Vérifié : tsc, eslint, 129 tests, build, `flow.mjs` SUCCÈS, `arabic-audit` 0 texte français, pas de débordement sur téléphone (390 px).

## 2026-12-01 — Lecture de la voix en continu
- Mesure en ligne : chaque phrase de la voix neuronale gratuite mettait 4 à 7 s à être générée avant d'être lue (le débit de la voix lui-même est normal, ~165 mots/min ; une consigne de rythme est lue à voix haute → abandonnée).
- Lecture en continu : `/api/tts` avec `stream:true` relaie le flux Google (`streamGenerateContent`, PCM 24 kHz) ; le navigateur joue chaque morceau dès son arrivée (WebAudio). 1er son mesuré côté Google : 0,9 s (gemini-3.8-flash-tts), 1,2 s (gemini-3.1-flash-tts-preview) au lieu de 4–7 s. La phrase complète est mise en cache.
- La 1re phrase d'un message est lue en continu ; les suivantes sont préparées en parallèle.
- Test `tests/e2e/voice-stream.mjs` (flux simulé, sans quota) : 1er son 0,1 s après réception, séance normale. Non vérifié de bout en bout avec la vraie voix : quotas gratuits du jour épuisés (retour le 2026-12-02 à 08:00 UTC).

## 2026-12-02 — Répondre pendant que le professeur parle
- Les boutons de réponse, le clavier et le micro s'activent dès que la question est affichée (avant : seulement à la fin de toute la lecture). Répondre coupe la voix.
- Le titre de la leçon n'est plus lu deux fois (il est déjà dans le bonjour) ; le bouton « Passer ⏭ » est bien visible pendant la lecture.
- Constat : la voix naturelle gratuite (10 phrases/jour/modèle) est épuisée dès la mi-journée ; ensuite la voix du téléphone lit tout le texte, d'où la longueur ressentie.
- Test `tests/e2e/answer-while-talking.mjs` (voix simulée 8 s/phrase) : réponse donnée pendant la lecture → acceptée, titre non relu.

## 2026-12-02 — Début de leçon : bonjour puis la question
- Le professeur dit bonjour puis lit la question ; l'explication de la leçon est affichée au tableau sans être lue, et lue (« Rappelle-toi : … ») à la 1re erreur ou au 1er indice ; « Explique autrement » la lit toujours.
- Mesure locale : 1re question lue en 11 s au lieu de 23 s. Tests : 22 tests tuteur (dont le nouveau), flow, micro, guided, answer-while-talking, voice-stream, upper, levels SUCCÈS.

## 2026-12-02 — Préparation de la mise en ligne sur domaine
- `SITE_URL` (lib/site.ts) : métadonnées de partage (Open Graph, Twitter), canonique, `robots.txt` et `sitemap.xml` dynamiques.
- Nouvelles pages : mentions légales, conditions d'utilisation et de vente (projets, informations légales via variables d'environnement) ; 404 et page d'erreur.
- Confidentialité mise à jour (IA de dialogue, voix via Gemini, offre gratuite pendant les tests).
- Fichiers SVG inutilisés supprimés. Checklist : MISE_EN_LIGNE.md.
- Vérifié : 130 tests, tsc, eslint, build, `flow.mjs`, `arabic-audit` (0 texte français), robots/sitemap/og avec un domaine d'exemple.
