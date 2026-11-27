# Consignes pour les agents (Claude, Codex, etc.)

## Avant de coder
Lire PROGRESS.md puis seulement le fichier utile (ARCHITECTURE / PEDAGOGY / SECURITY / CURRICULUM_SOURCES). Ne pas relire tout le dépôt.

## Carte du code
- `src/curriculum/` — programmes (multi-pays). Ajouter une compétence ici, avec `sources` et `verification` honnêtes.
- `src/engine/` — pédagogie pure, sans I/O : `exercises` (générateurs + solveur indépendant + diagnostic), `learner` (BKT, révisions, prérequis), `placement`, `tutor` (machine à états), `whiteboard` (types de scène).
- `src/lib/` — `safety`, `ai` (client unique, modèles/tarifs, garde-fou, usages), `db`, `auth`, `service` (orchestration), `http`.
- `src/app/api/*` — routes minces ; `src/components/` — Classroom, Whiteboard, ParentDashboard.

## Règles non négociables
1. Tout nouveau générateur a un cas dans `independentSolve` calculé **autrement**, et des erreurs typiques dans `diagnoseError`. Le test des 2 000 graines doit passer.
2. Aucune sortie LLM n'atteint l'enfant sans `validateTutorText`. Les sujets sensibles ont des réponses fixes (pas de génération).
3. Ne jamais marquer une compétence `verified_official` sans page du document officiel.
4. Toute route qui touche un enfant passe par `requireChild`.
5. Ne pas activer de service payant ; ne pas mettre d'identifiant de modèle dans les commits.
6. Ne déclarer « testé » que ce qui a été exécuté ; mettre à jour TEST_REPORT.md et PROGRESS.md.

## Commandes
`npm test` · `npx tsc --noEmit` · `npx eslint src --quiet` · `npx next build` · E2E : `BASE=… node tests/e2e/flow.mjs`
