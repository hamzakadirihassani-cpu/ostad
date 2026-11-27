# Ostad — professeur particulier IA pour le primaire marocain

Un professeur virtuel qui fait réfléchir l'enfant : il explique au tableau, pose des questions, repère la notion qui bloque vraiment et revient sur les bases avant d'avancer. Français, arabe, darija.

Le cœur pédagogique (exercices, corrections, diagnostic, mémoire, progression) est **déterministe et testé** ; l'IA générative n'est utilisée que pour les questions libres et la lecture de photos, sous garde-fous. **L'application fonctionne entièrement sans clé API.**

## Démarrer
```bash
npm install
cp .env.example .env.local   # facultatif : GEMINI_API_KEY (ou ANTHROPIC_API_KEY) pour les questions libres et les photos
npm run dev                  # http://localhost:3000
```
Créez un compte famille, ajoutez un enfant, puis « Lancer la séance ».

## Tests
```bash
npm test                     # 55 tests unitaires/intégration (+ `LIVE=1 npx vitest run --config vitest.live.config.ts` : appels IA réels)
npm run build && npm start   # puis, dans un autre terminal :
BASE=http://localhost:3000 npm run test:e2e      # parcours complet dans Chromium (Playwright requis)
BASE=http://localhost:3000 npm run test:latency
```

## Déploiement
```bash
docker build -t ostad .
docker run -p 3000:3000 -v ostad-data:/data -e GEMINI_API_KEY=... ostad
```
Données dans `/data/ostad.sqlite` (volume). Node 22 requis hors Docker (`node:sqlite`).
Coûts IA mesurés : `GET /api/admin/costs` avec `Authorization: Bearer $OSTAD_ADMIN_TOKEN`.

## Documentation
| Fichier | Contenu |
|---|---|
| ARCHITECTURE.md | schéma, choix techniques, limites |
| PEDAGOGY.md | comportement du professeur, modèle de l'élève |
| CURRICULUM_SOURCES.md | sources vérifiées et manquantes |
| SECURITY.md | protection des mineurs, cadre légal |
| ROADMAP.md | jalons, modèle commercial, coûts estimés |
| TEST_REPORT.md | ce qui a été testé (et pas) |
| PROGRESS.md | journal d'avancement |
| CLAUDE.md / AGENTS.md | consignes pour les agents de développement |
