# Feuille de route

## Jalon 1 — Premier parcours complet : Maths, 3e année (et prérequis 1re–2e) ✅ livré
Critères d'acceptation (tous vérifiés par des tests exécutés, voir TEST_REPORT.md) :
- [x] 13 compétences avec graphe de prérequis, sources et statut de vérification
- [x] Exercices générés et vérifiés par un solveur indépendant (0 erreur sur 78 000)
- [x] Indices socratiques, correction pas à pas, autre explication, darija
- [x] Recherche de la lacune réelle (scénario division/tables)
- [x] BKT + répétition espacée persistés
- [x] Évaluation initiale adaptative + parcours 4 semaines
- [x] Aide aux devoirs (saisie ; photo si clé IA)
- [x] Espace parents : progrès, difficultés, temps, recommandations, réglages, comptes rendus, multi-enfants, export, suppression
- [x] Sécurité enfants (voir SECURITY.md), interface arabe RTL, mobile

## Jalon 2 — Validation (bloquant avant vente)
- [ ] Obtenir le منهاج 2021 officiel et passer les compétences en `verified_official` (humain)
- [ ] Revue par 3 enseignants du primaire : textes arabe/darija, indices, progression
- [ ] Clé API : mesurer coûts et qualité réels des questions libres et de la lecture de photos (jeu de 50 photos de cahiers)
- [ ] Pilote 20 familles, 4 semaines ; mesurer progression pré/post
- [ ] Revue juridique (CNDP, CGU, politique de confidentialité)

## Jalon 3 — Extension Maths 1re → 6e
Nombres jusqu'au million, décimaux, fractions (opérations), proportionnalité, mesures, géométrie (figures SVG interactives), problèmes.  Le moteur est générique : une compétence = métadonnées + générateur + solveur + erreurs typiques.

## Jalon 4 — Langues : dictée et lecture accompagnée
Français puis arabe ; dictée (TTS, saisie/photo, explication des erreurs), lecture avec compréhension ; reconnaissance vocale serveur pour la prononciation et la darija.

## Jalon 5 — Expérience
Mini-jeux, histoires interactives, examens blancs chronométrés, révision avant contrôle, caméra en direct, voix temps réel (LiveKit), PIN parent, notifications parent hebdomadaires.

## Jalon 6 — Commercialisation
Paiement (essai 14 j déjà modélisé), offres, quotas, tableau admin (coûts déjà exposés via `/api/admin/costs`), offre établissements (comptes enseignants, classes), PostgreSQL, multi-instance, supervision.

## Modèle commercial proposé (à valider sur le marché)
| Offre | Prix indicatif | Contenu |
|---|---|---|
| Essai | 14 jours gratuits | tout |
| Mensuel | 79 MAD / mois / enfant | |
| Annuel | 690 MAD / an / enfant | ≈ 2 mois offerts |
| Famille | 129 MAD / mois jusqu'à 3 enfants | |
| Établissement | sur devis, par élève actif | tableau enseignant |

## Coûts estimés (ESTIMATIONS — aucun appel IA réel mesuré, pas de clé disponible)
Hypothèses : le cours lui-même ne coûte rien (déterministe, voix du navigateur). Séance de 30 min = 4 questions libres (≈ 1 000 tokens entrée + 350 sortie chacune) ; 8 photos/mois (≈ 1 800 entrée + 400 sortie) ; 12 séances/mois. Tarifs Anthropic au 2026-11-27.

| | Opus 5.5 partout | Haiku 5.5 pour les questions, Opus 5.5 pour les photos |
|---|---|---|
| Séance de 30 min (IA) | ≈ 0,044 $ | ≈ 0,001 $ |
| Élève actif / mois | ≈ 0,65 $ (plafonné par le budget de 0,05 $/jour) | ≈ 0,13 $ |
| 100 élèves / mois | ≈ 65 $ + hébergement ≈ 10 $ | ≈ 13 $ + 10 $ |
| 1 000 élèves / mois | ≈ 650 $ + ≈ 40 $ | ≈ 130 $ + 40 $ |
| 10 000 élèves / mois | ≈ 6 500 $ + ≈ 300 $ (PostgreSQL managé, plusieurs instances) | ≈ 1 300 $ + 300 $ |

Les coûts **réellement mesurés** apparaîtront dans `ai_usage` / `/api/admin/costs` dès qu'une clé sera configurée. Une voix neuronale serveur (TTS/STT payants) n'est pas incluse.
