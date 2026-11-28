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
| Données | **PostgreSQL** si `DATABASE_URL`/`NETLIFY_DATABASE_URL` (production, Netlify DB / Neon) ; sinon SQLite intégré (local, tests) — même interface asynchrone, « ? » convertis en `$n` | gratuit, sans service en local | pgvector pour le RAG quand le corpus grossit |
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

## Professeurs animés et voix (Prof. Salma / Prof. Amine)
- **Avatars illustrés vectoriels** (`src/components/TalkingAvatar.tsx`) : style chaleureux volontaire (une photo réaliste animée produisait un effet inquiétant et a été abandonnée). Bouche paramétrique (ouverture, largeur, arrondi, sourire, dents, langue), clignements, regard, sourcils, tête, respiration, bulles de réflexion. Rien à télécharger, 60 images/s.
- **Lèvres** : `lib/avatar/visemes.ts` (FR/AR/EN/darija) ; recalage sur les mots (voix navigateur) ou étirement sur la durée réelle + niveau sonore mesuré (voix neuronale).
- **Mouvements** : `lib/avatar/motion.ts` — bruit lissé non périodique, états écoute / réflexion / parole.
- **Voix** (`lib/voice/teacherVoice.ts`) : 1) voix neuronale Gemini via `/api/tts` (`lib/ai/tts.ts`, voix Kore / Puck, cache disque par phrase, préchargement de la phrase suivante, arrêt 10 min après un refus de quota) ; 2) sinon meilleure voix du navigateur (priorité « Natural / Neural / Online / Google »).
- **Échange tour par tour** (`Classroom.tsx`) : le prof dit chaque phrase (sous-titre + tableau), pose la question, puis attend (« À toi ! ») ; réponses par boutons adaptés (< = >, pavé numérique, quotient/reste, fraction), micro, « je ne sais pas », indice, autre explication, question libre ; l'enfant peut interrompre.

## Interface (refonte maquettes)
- Charte : `src/app/globals.css` (tokens bleu nuit / turquoise / crème / doré, propriétés logiques pour le RTL), polices `@fontsource` (aucun appel externe).
- Langue : cookie `ostad_lang` lu par `layout.tsx` (lang/dir), textes dans `src/lib/i18n.ts`, sélecteur `components/ui/LangSwitch.tsx`, en-tête `components/ui/SiteHeader.tsx`.
- Pages : `/` accueil, `/connexion`, `/abonnements`, `/famille`, `/famille/[id]` (tableau de bord), `/classe/[id]` (espace enfant → choix du professeur → classe → bilan), `/admin` (+ `GET /api/admin/overview`, jeton `OSTAD_ADMIN_TOKEN`).
- Professeurs : `Portrait3D.tsx` (personnages 3D animés, interface identique à `TalkingAvatar`) ; bascule « Visage animé » vers l'avatar illustré à synchronisation labiale.

## Voix naturelle (Piper)
`public/piper/worker.mjs` (Web Worker) : phonétiseur espeak-ng (WASM) + onnxruntime-web (WASM, 1 fil) + modèle `fr_FR-upmc-medium` (int8 pour Salma, complet pour Amine), cache `ostad-piper-v1`. Client : `src/lib/voice/piper.ts` (état, téléchargement, `speakFr` pour lire « × », « ÷ »…). `TeacherVoice.engineFor` fixe le moteur par séance et par langue : Gemini (si `OSTAD_TTS_NEURAL=1`) > Piper (français, prêt) > navigateur. CSP : `'wasm-unsafe-eval'`, `worker-src 'self'`. Fichiers lourds non versionnés : `scripts/fetch-voice.sh` (empreintes dans `scripts/voice-files.sha256`).
