# Architecture

```
Navigateur (PWA)            Serveur Next.js (Node 22)                        Externes (optionnels)
─────────────────           ──────────────────────────────────────────       ─────────────────────
Classroom.tsx  ──POST──▶ /api/tutor ─▶ service.tutorTurn
 • voix (Web Speech)          │  1. safety/filter  (données perso, détresse,
 • tableau SVG + dessin       │     injection, contenu inapproprié)
 • indices / reformulation    │  2. engine/tutor   (machine à états, déterministe)
                              │       ├ engine/exercises (générateurs + solveur indépendant)
                              │       ├ engine/learner   (BKT, Leitner, graphe de prérequis)
                              │       └ engine/placement (évaluation initiale, parcours)
                              │  3. ai/tutorAi (seulement questions libres)  ──▶ Anthropic API
                              │       └ ai/guard (nombres vérifiés, pas de réponse, sécurité)
                              │  4. db (SQLite node:sqlite, schéma compatible PostgreSQL)
ParentDashboard ─GET──▶ /api/parent/report · export · account
Homework (photo) ─POST─▶ /api/homework ─▶ ai lecture structurée (JSON schema) ─▶ moteur déterministe
```

## Principes
1. **Le LLM n'est pas le professeur, c'est un outil du professeur.** Déroulé, choix des exercices, corrections, diagnostic, mémoire : code déterministe et testé. Sans clé API, tout fonctionne.
2. **Aucun exercice non vérifié.** Chaque exercice est recalculé par un solveur indépendant (addition répétée, soustractions successives) avant d'être montré (`validateExercise`).
3. **Aucun nombre inventé.** Toute sortie LLM est rejetée si elle contient un nombre absent du contexte vérifié ou la réponse de l'exercice en cours (`ai/guard.ts`) → repli déterministe.
4. **Indépendance fournisseur.** `ai/client.ts` est le seul point d'appel ; modèles choisis par variables d'environnement (`ai/models.ts`). Ajouter un fournisseur = une implémentation de `callModel`.
5. **Séparation stricte des comptes.** Toute route vérifie `ownsChild(parentId, childId)` ; sessions chargées par `id AND child_id`.

## Modèle de données
`parents` → `children` → (`child_settings`, `skill_states` [JSON SkillState par compétence], `tutor_sessions` [état sérialisé], `attempts`, `alerts`, `ai_usage`, `study_plans`). Suppression en cascade.

Curriculum (code, versionné) : `Program { country, grades, subjects, skills[], sources[] }` ; `Skill { id, grade, chapter, prerequisites[], generator, verification, sources[], explanation{fr,ar,darija}, realLifeExample }`.

## Choix techniques
| Besoin | Choix actuel | Raison | Évolution prévue |
|---|---|---|---|
| Web/app | Next.js 15 App Router, TS | SSR + API dans un seul déploiement, PWA | — |
| Données | SQLite intégré (`node:sqlite`) | zéro service, gratuit, tests en mémoire | PostgreSQL (+ pgvector pour RAG quand le corpus grossit) ; Supabase possible |
| RAG | recherche lexicale sur 13 explications validées | corpus minuscule, exact, traçable (id de source) | embeddings pgvector + citations |
| Voix | Web Speech API (TTS + STT du navigateur) | gratuit, latence nulle côté serveur | LiveKit/WebRTC + STT multilingue (darija) + TTS neuronal quand budget validé |
| LLM | **Gemini** (`gemini-3.5-flash`, secours `gemini-3.5-flash-lite`, réflexion `low`, délai 10 s) via REST ; ou Anthropic (`claude-opus-5-5`) via SDK | choix par `OSTAD_AI_PROVIDER` ; mêmes garde-fous pour les deux | routage par tâche selon les mesures |
| Vision | sortie structurée JSON schema → opérations → moteur | le LLM lit, il ne corrige pas | — |
| Coûts | `ai_usage` par appel, budget journalier par enfant, `/api/admin/costs` | contrôle par élève | quotas par offre |
| Déploiement | `output: standalone` + Dockerfile | — | — |

## Limites connues
- Limitation de débit en mémoire (une instance) ; Redis en multi-instance.
- `node:sqlite` est marqué expérimental dans Node 22 (avertissement au démarrage).
- La caméra en direct n'est pas implémentée (photo uniquement).

## Avatars parlants (Prof. Amine / Prof. Salma)
- **Hors ligne, une fois** : `scripts/avatar/detect.html` (Face Mesh 478 pts via `@vladmandic/human`, MIT) → `scripts/avatar/<nom>.landmarks.json` ; `node scripts/avatar/build.mjs amine salma` → maillage triangulé (Delaunator, ISC) + poids (tête, mâchoire, commissures, sourcils, lèvre sup.) dans `public/avatars/<nom>.json` (≈ 40 ko).
- **Navigateur, temps réel** : `TalkingAvatar.tsx` (WebGL 1) déforme la photo ; cavité buccale + bande des dents sous le maillage ; repli image fixe si WebGL absent ; pause quand l'onglet est caché.
- **Lèvres** : `lib/avatar/visemes.ts` — visèmes depuis le texte (FR/AR/EN/darija), recalés sur `SpeechSynthesisUtterance.onboundary`.
- **Visage** : `lib/avatar/motion.ts` — bruit lissé non périodique (tête), clignements aléatoires (parfois doubles), saccades, sourcils ; états `idle / listening / thinking / speaking`.
- Coût : 0 (aucun serveur, aucune vidéo, voix du navigateur). Changer de photo : remplacer `public/avatars/<nom>.webp` (512×512), relancer détection + build.
