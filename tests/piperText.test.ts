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

import { speechAr, speechFr } from "@/lib/voice/speech";
describe("lecture à voix haute des maths (toutes voix)", () => {
  it("arabe", () => {
    expect(speechAr("احسب: 3 × 8")).toBe("احسب: 3 ضرب 8");
    expect(speechAr("احسب: 1/3 × 2/5")).toBe("احسب: 1 على 3 ضرب 2 على 5");
    expect(speechAr("قارن: 3,5 … 3,45")).toBe("قارن: 3 فاصلة 5 ، 3 فاصلة 45");
    expect(speechAr("2 س 15 د = كم دقيقة؟")).toBe("2 ساعة و15 دقيقة يساوي كم دقيقة؟");
    expect(speechAr("ما مساحته (بالسنتيمتر المربع)؟ 12 سم²")).toBe("ما مساحته (بالسنتيمتر المربع)؟ 12 سنتيمتر مربع");
    expect(speechAr("كم يساوي 20 % من 150 درهما؟")).toBe("كم يساوي 20 في المئة من 150 درهما؟");
    expect(speechAr("42 ÷ 6")).toBe("42 قسمة على 6");
  });
  it("français", () => {
    expect(speechFr("Calcule : 12,5 + 3,75")).toBe("Calcule : 12 virgule 5 plus 3 virgule 75");
    expect(speechFr("aire (en cm²) ; 20 % de 150 DH")).toBe("aire (en centimètres carrés) ; 20 pour cent de 150 dirhams");
    expect(speechFr("3 h 15 min = combien de minutes ?")).toBe("3 heures 15 minutes égale combien de minutes ?");
    expect(speechFr("Calcule : 5²")).toBe("Calcule : 5 au carré");
  });
});
