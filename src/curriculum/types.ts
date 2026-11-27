/**
 * Modèle curriculaire multi-pays.
 * Hiérarchie : Pays → Programme → Année → Matière → Chapitre → Compétence (skill) → Objectif.
 * Chaque compétence porte ses sources et son statut de vérification : on n'affirme
 * jamais qu'un contenu appartient au programme officiel sans source.
 */

export type Lang = "fr" | "ar" | "darija" | "en";
export type Localized = Partial<Record<Lang, string>> & { fr: string };

export type VerificationStatus =
  /** Vérifié contre le document officiel du ministère (référence précise). */
  | "verified_official"
  /** Thème confirmé par une source secondaire fiable (ex. encyclopédie TIMSS) ; placement par année à confirmer. */
  | "aligned_secondary"
  /** Prérequis pédagogique ajouté par l'équipe, non rattaché à un texte officiel. */
  | "pedagogical_prerequisite";

export interface SourceRef {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  /** Extrait ou page. */
  locator?: string;
  /** Date de consultation ISO. */
  accessed: string;
}

export interface Skill {
  id: string;
  subject: SubjectId;
  /** Année où la compétence est principalement travaillée (1..6 pour le primaire). */
  grade: number;
  chapter: string;
  title: Localized;
  objective: Localized;
  prerequisites: string[];
  /** Identifiant du générateur d'exercices déterministe. */
  generator: string;
  verification: VerificationStatus;
  sources: string[];
  /** Explication de référence validée (affichée telle quelle ou reformulée sous contrôle). */
  explanation: Localized;
  /** Exemple concret du quotidien. */
  realLifeExample: Localized;
}

export type SubjectId =
  | "math"
  | "french"
  | "arabic"
  | "english"
  | "science"
  | "history_geo"
  | "civics"
  | "islamic_ed"
  | "art"
  | "pe";

export interface Program {
  country: string; // ISO 3166 alpha-2
  id: string;
  name: Localized;
  grades: { level: number; name: Localized }[];
  subjects: { id: SubjectId; name: Localized; instructionLanguage: Lang; status: "available" | "planned" }[];
  skills: Skill[];
  sources: SourceRef[];
}
