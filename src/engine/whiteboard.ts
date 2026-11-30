/** Description déclarative du tableau blanc : rendue en SVG côté client, animée étape par étape. */
export type SceneItem =
  /**
   * Opération posée. Correction guidée : `focus` = colonne surlignée (0 = unités), `result` = chiffres
   * déjà écrits sous la barre et `carries` = retenues au-dessus, tous deux indexés depuis les unités.
   */
  | { type: "column"; a: number; b: number; op: "+" | "−" | "×"; focus?: number; result?: (number | null)[]; carries?: (number | null)[] }
  | { type: "blocks"; value: number }
  | { type: "place_value"; value: number }
  | { type: "groups"; groups: number; size: number }
  | { type: "array"; rows: number; cols: number }
  | { type: "share"; total: number; people: number }
  | { type: "fraction_bar"; num: number; den: number }
  | { type: "text"; text: string }
  /** Lignes de calcul (division guidée) : `tone` colore la ligne (en cours / trop grand / juste). */
  | { type: "lines"; lines: { text: string; ar?: string; tone?: "focus" | "no" | "ok" }[] }
  /** Objets dessinés à compter ; `crossed` = objets barrés (soustraction) ; `plus` = second groupe (addition). */
  | { type: "objects"; count: number; emoji: string; crossed?: number; plus?: number };

export interface Scene {
  title: string;
  items: SceneItem[];
}
