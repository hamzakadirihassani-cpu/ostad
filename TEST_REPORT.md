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

## Avatars parlants (`tests/avatar.test.ts` + `tests/e2e/avatar.mjs`)
- Unitaires (8) : visèmes FR/AR/darija/EN (ouvertures et fermetures m/b/p/م/ب), recalage sur les mots, clignements irréguliers (> 15 en 2 min, aucun intervalle fixe), tête sans période, regard vers le haut en réflexion, sourcils levés à l'écoute, image intacte au repos, lèvre inférieure seule qui descend, corps immobile.
- Navigateur (Chromium, WebGL logiciel) : avatar chargé, **60 images/s**, mâchoire de −0,27 à 0,92 pendant une phrase, refermée en fin de parole, états parole/écoute, arabe, changement de professeur, aucune erreur JS. Parcours E2E complet toujours vert.
- **Non testé** : synchronisation avec une vraie voix (le navigateur de test n'a pas de synthèse vocale — la parole a été simulée via la même interface que les événements de la voix), rendu sur vrais téléphones.

## NON testé (et pourquoi)
| Élément | Raison |
|---|---|
| Fournisseur Anthropic en réel ; coût en $ de Gemini | Pas de clé Anthropic ; tarifs Gemini non vérifiés |
| Reconnaissance de l'arabe/darija à l'oral, synthèse vocale | Dépend du navigateur et des voix installées ; Chromium headless n'en a pas |
| Photos de vrais cahiers (écriture d'enfant, arabe) | Testé seulement sur une image générée ; il faut un jeu de vraies photos |
| Image Docker | Démon Docker indisponible dans cet environnement |
| Validation pédagogique par des enseignants, conformité au programme officiel | Requiert des humains et le document officiel (voir CURRICULUM_SOURCES.md) |
