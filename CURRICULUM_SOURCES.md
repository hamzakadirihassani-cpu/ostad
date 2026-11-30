# Sources curriculaires

Règle : aucun contenu n'est présenté comme « programme officiel » sans source. Chaque compétence (`src/curriculum/ma/program.ts`) porte un statut :

| Statut | Signification |
|---|---|
| `verified_official` | Vérifié contre le document officiel du MEN (page citée) |
| `aligned_secondary` | Thème confirmé par une source secondaire fiable ; **année exacte à confirmer** |
| `pedagogical_prerequisite` | Prérequis ajouté par l'équipe, pas un texte officiel |

**État au 2026-11-27 : 0 compétence `verified_official`, 13 `aligned_secondary`.** L'espace parents l'affiche (astérisque).

## Sources consultées

### `timss2023-ma` — consultée, utilisée
- *TIMSS 2023 Encyclopedia — Morocco*, IEA / Boston College (chapitre rédigé par le ministère marocain).
- https://timss2023.org/wp-content/uploads/2024/10/Morocco.pdf (consulté le 2026-11-27).
- Ce qu'elle établit :
  - p. 4 : « As of 2018, an adapted version of the mathematics syllabus has been implemented in the first, second, third, and fourth grades of primary schools », avec ajout d'un chapitre sur les fractions, lien avec la vie quotidienne, analyse de données et graphiques.
  - pp. 4–5 (Exhibit 2) : contenus du primaire, **non ventilés par année** : nombres 0 à 999 999, addition, soustraction, multiplication, division, calcul mental, division par un nombre à un chiffre, proportionnalité, multiples et diviseurs, décimaux, fractions ; mesure (longueurs, masses, périmètres, contenances, aires, temps, monnaie) ; géométrie (figures, parallélisme, orthogonalité, symétrie axiale, solides).
  - p. 7 : passage d'une année à l'autre sur contrôle continu, seuil 10/20.
- Ce qu'elle **n'établit pas** : l'année de chaque notion, la langue d'enseignement des maths, le volume horaire.

### `men-minhaj-2021` — identifiée, NON consultée
- « المنهاج الدراسي للتعليم الابتدائي — صيغة منقحة » (MEN, juillet 2021).
- Seules des copies sur des sites tiers (tarbawya.com, mostajadat-alwadifa.com) ont été trouvées ; elles ne sont pas des sources officielles et la page consultée ne contenait pas le document.
- **Action requise (humaine) :** obtenir la copie officielle (men.gov.ma, AREF ou inspection) et passer chaque compétence en `verified_official` avec la page.

### `men-minhaj-2021-competences`, `-g2`, `-g4`, `-g5`, `-g6` — résumé consulté, utilisé (2026-11-30)
Résumé Ask Maeve d'une copie du curriculum 2021, avec les numéros de page du document original : compétences de fin d'année pp. 289–291 ; 2e année pp. 305–306 ; mesure 4e p. 316 ; 5e pp. 319–323 ; 6e pp. 326–331 ; matrice pp. 333–346. Source secondaire : les 26 compétences ajoutées restent `aligned_secondary`. Le programme détaillé de 3e manque dans le résumé ; le tableau de 4e y paraît mêlé à la 5e : on s'appuie alors sur les compétences de fin d'année. Le PDF officiel (men.gov.ma/Ar/Documents/NCurrPrim29072020.pdf) n'a pas pu être téléchargé (connexion coupée).

## Points ouverts
1. **Année de chaque compétence** : placement actuel fondé sur la pratique courante des manuels ; à confirmer.
2. **Langue d'enseignement des mathématiques** : marquée `ar` ; à vérifier avec la loi-cadre 51-17 (alternance linguistique) et son application réelle par niveau. L'application affiche les énoncés en arabe ou en français et les explications aussi en darija.
3. **Manuels autorisés** : liste officielle des manuels par année non encore collectée.
4. **Autres matières** (arabe, français, anglais, éveil scientifique, éducation islamique, sociales, citoyenneté) : `planned`, aucune source collectée.
5. **Autres pays** (FR, BE, CA) : le modèle `Program` est multi-pays ; aucun programme saisi.
