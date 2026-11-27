# Rapport de tests — 2026-11-27

Tous les résultats ci-dessous proviennent de commandes réellement exécutées dans cette session.

## Tests unitaires et d'intégration — `npm test` (Vitest) : **54/54 réussis**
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

## NON testé (et pourquoi)
| Élément | Raison |
|---|---|
| Appels réels au LLM (questions libres, lecture de photo), qualité, latence, coût mesuré | Aucune clé `ANTHROPIC_API_KEY` dans l'environnement ; aucun service payant activé |
| Reconnaissance de l'arabe/darija à l'oral, synthèse vocale | Dépend du navigateur et des voix installées ; Chromium headless n'en a pas |
| Photos de cahiers réelles | Pas de jeu de photos ; nécessite la clé IA |
| Image Docker | Démon Docker indisponible dans cet environnement |
| Validation pédagogique par des enseignants, conformité au programme officiel | Requiert des humains et le document officiel (voir CURRICULUM_SOURCES.md) |
