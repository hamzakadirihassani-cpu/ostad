# Pédagogie

## Ce que fait le professeur à chaque réponse
| Situation | Comportement (code : `engine/tutor.ts`) |
|---|---|
| Bonne réponse sans aide | Félicitation sobre et variée (« Tu peux m'expliquer comment tu as fait ? »), exercice suivant, difficulté ajustée à la maîtrise |
| Bonne réponse après indices | « Les indices t'ont aidé : essaie d'abord seul » ; crédit réduit dans le modèle |
| 1re et 2e erreur | Diagnostic de l'erreur typique affiché (ex. « Oubli de la retenue »), puis indice socratique (question, puis indice visuel) — **jamais la réponse** |
| 3e erreur ou « je ne sais pas » | Correction pas à pas au tableau, synchronisée avec la voix, puis nouvel exercice du même type |
| 2 échecs consécutifs sur une notion | **Recherche de la vraie lacune** : on teste les prérequis directs (le suspect désigné par l'erreur en premier). Base solide → retour avec une autre explication. Lacune → on enseigne ce prérequis, puis retour automatique (`returnStack`) |
| « Autre explication » | Rotation : règle → exemple de la vie quotidienne → exemple résolu au tableau ; la 3e bascule en darija |
| Maîtrise (P ≥ 0,9 et 3 réussites d'affilée) | Notion suivante (jamais si les prérequis ne sont pas acquis) |
| Temps parental écoulé | Bilan et fin |

Exemple du cahier des charges, vérifié par test (`tests/tutor.test.ts`) : un enfant échoue à 42 ÷ 6 → le tuteur sonde le partage équitable et les tables ; il échoue aux tables → il enseigne les tables, puis revient à la division.

## Modèle de l'élève (`engine/learner.ts`)
- **Bayesian Knowledge Tracing** par compétence (pInit 0,2 ; pLearn 0,15 ; pSlip 0,1 ; pGuess 0,2 ; une bonne réponse avec indices compte moins).
- **Répétition espacée** : boîtes de Leitner (1, 2, 4, 7, 15, 30 jours). Une réussite sans aide fait monter, une erreur fait reculer de 2 boîtes.
- Conservés par compétence : maîtrise, erreurs récurrentes (par code), tentatives, série, dernière pratique, prochaine révision, origine de l'estimation (pratique / évaluation initiale).
- Une maîtrise seulement **inférée** par l'évaluation initiale n'est pas une preuve : elle est re-vérifiée en cas d'échec sur une notion dépendante.

## Choix de la prochaine activité
1. Révisions dues ; 2. remédiation des années antérieures ; 3. notions fragiles ; 4. nouvelle notion dont tous les prérequis sont acquis.

## Évaluation initiale (`engine/placement.ts`)
Bienveillante (« ce n'est pas une note »), 14 questions max, 1 à 2 items par compétence ; réussite ⇒ prérequis inférés acquis, échec ⇒ notions dépendantes marquées à travailler. Produit acquis / fragiles / lacunes et un parcours de 4 semaines (3 séances + 1 révision par semaine). Ce n'est **pas** un diagnostic psychologique ou médical.

## Erreurs typiques reconnues (17)
Retenue oubliée ou mal placée, « petit du grand », addition au lieu de multiplication, erreur d'une ligne de table, multiplication au lieu de division, reste ≥ diviseur, reste oublié, fraction inversée, parts coloriées / non coloriées, unités comparées avant les dizaines, positions lues à l'envers… Chacune pointe vers le prérequis suspect.

## Langues
Énoncés dans la langue d'enseignement (arabe ou français) ; explications, encouragements et consignes aussi en darija (écriture arabe). Chiffres arabes orientaux acceptés en saisie (٤٢). Calculs isolés en LTR dans le texte arabe.

## Ton
Encourager sans infantiliser, corriger sans humilier (« les erreurs servent à apprendre »), jamais de points perdus visibles, pas de séries à préserver ni de récompenses aléatoires.

## À valider par de vrais enseignants (bloquant avant commercialisation)
Formulations arabe/darija, progression et seuils, pertinence des indices, placement par année (voir CURRICULUM_SOURCES.md).

## Réponse fausse : on reste sur la même question
Une réponse fausse (ou « je ne sais pas ») ne fait jamais passer à l'exercice suivant, en cours comme en évaluation : indice(s), puis solution étape par étape au tableau, puis l'enfant écrit lui-même la bonne réponse. La mesure (évaluation initiale, BKT, sondage des prérequis) ne compte que la 1re réponse : la reprise ne donne aucun crédit de maîtrise.

## Correction guidée au tableau
Quand l'enfant bloque sur une opération posée, le professeur ne donne pas la solution d'un bloc : il surligne une colonne, pose une petite question (« Combien font 6 × 4 ? »), écrit le chiffre et la retenue, puis passe à la colonne suivante. L'enfant lit enfin le résultat au tableau et l'écrit. Disponible pour la multiplication posée ; à étendre.
