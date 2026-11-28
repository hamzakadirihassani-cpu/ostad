import { describe, expect, it } from "vitest";
import { speakFr } from "@/lib/voice/piper";

describe("lecture à voix haute des maths (voix naturelle)", () => {
  it("opérations et années", () => {
    expect(speakFr("Combien font 6 × 4 ?")).toBe("Combien font 6 fois 4 ?");
    expect(speakFr("42 ÷ 6 = 7")).toBe("42 divisé par 6 égale 7");
    expect(speakFr("52 − 27")).toBe("52 moins 27");
    expect(speakFr("47 + 38 + la retenue 1")).toBe("47 plus 38 plus la retenue 1");
    expect(speakFr("3e année (3AP)")).toBe("troisième année (troisième année)");
    expect(speakFr("Prof. Salma")).toBe("Professeur Salma");
    expect(speakFr("3/4")).toBe("3 sur 4");
  });
});
