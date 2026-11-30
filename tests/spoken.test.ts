import { describe, it, expect } from "vitest";
import { wordsToDigits, extractSpokenAnswer } from "@/engine/spoken";

describe("nombres dits au micro", () => {
  const cases: [string, string][] = [
    ["vingt-trois", "23"], ["dix-sept", "17"], ["soixante-douze", "72"], ["quatre-vingt-dix-sept", "97"], ["vingt et un", "21"],
    ["cent vingt-trois", "123"], ["trois cents", "300"], ["deux mille trois cent quinze", "2315"], ["soixante et onze", "71"],
    ["ثلاثة وعشرون", "23"], ["خمسة و عشرين", "25"], ["مئة وخمسة وعشرون", "125"], ["ثلاثة عشر", "13"], ["أحد عشر", "11"],
    ["تلاتة وعشرين", "23"], ["جوج", "2"], ["طناش", "12"], ["ميتين", "200"],
  ];
  for (const [w, d] of cases) it(`${w} → ${d}`, () => expect(wordsToDigits(w)).toBe(d));

  it("extrait la réponse d'une phrase", () => {
    expect(extractSpokenAnswer("je pense que c'est vingt-trois", "integer")).toEqual({ kind: "integer", value: 23 });
    expect(extractSpokenAnswer("huit fois sept ça fait cinquante-six", "integer", [8, 7])).toEqual({ kind: "integer", value: 56 });
    expect(extractSpokenAnswer("الجواب هو تلاتة وعشرين", "integer")).toEqual({ kind: "integer", value: 23 });
    expect(extractSpokenAnswer("sept reste deux", "qr")).toEqual({ kind: "qr", quotient: 7, remainder: 2 });
    expect(extractSpokenAnswer("سبعة والباقي جوج", "qr")).toEqual({ kind: "qr", quotient: 7, remainder: 2 });
    expect(extractSpokenAnswer("trois sur quatre", "fraction")).toEqual({ kind: "fraction", num: 3, den: 4 });
    expect(extractSpokenAnswer("douze virgule cinq", "decimal")).toEqual({ kind: "decimal", value: 12.5 });
    expect(extractSpokenAnswer("plus grand", "choice")).toEqual({ kind: "choice", value: ">" });
    expect(extractSpokenAnswer("je comprends pas la question", "integer")).toBeNull();
  });
});
