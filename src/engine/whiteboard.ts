/** Description déclarative du tableau blanc : rendue en SVG côté client, animée étape par étape. */
export type SceneItem =
  | { type: "column"; a: number; b: number; op: "+" | "−" | "×" }
  | { type: "blocks"; value: number }
  | { type: "place_value"; value: number }
  | { type: "groups"; groups: number; size: number }
  | { type: "array"; rows: number; cols: number }
  | { type: "share"; total: number; people: number }
  | { type: "fraction_bar"; num: number; den: number }
  | { type: "text"; text: string };

export interface Scene {
  title: string;
  items: SceneItem[];
}
