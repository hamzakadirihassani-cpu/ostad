/** Description déclarative du tableau blanc : rendue en SVG côté client, animée étape par étape. */
export type SceneItem =
  | { type: "column"; a: number; b: number; op: "+" | "−" | "×" }
  | { type: "blocks"; value: number }
  | { type: "place_value"; value: number }
  | { type: "groups"; groups: number; size: number }
  | { type: "array"; rows: number; cols: number }
  | { type: "share"; total: number; people: number }
  | { type: "fraction_bar"; num: number; den: number }
  | { type: "text"; text: string }
  /** Objets dessinés à compter ; `crossed` = objets barrés (soustraction) ; `plus` = second groupe (addition). */
  | { type: "objects"; count: number; emoji: string; crossed?: number; plus?: number };

export interface Scene {
  title: string;
  items: SceneItem[];
}
