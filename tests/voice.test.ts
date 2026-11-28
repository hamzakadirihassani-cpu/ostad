import { describe, expect, it } from "vitest";
import { lockedVoice, pickBrowserVoice } from "@/lib/voice/teacherVoice";

const V = (name: string, lang: string) => ({ name, lang, voiceURI: name, default: false, localService: true }) as SpeechSynthesisVoice;
const voices = [V("Thomas", "fr-FR"), V("Microsoft Denise Online (Natural)", "fr-FR"), V("Google français", "fr-FR"), V("Maged", "ar-SA")];

describe("voix verrouillée", () => {
  it("choisit la meilleure voix au premier usage", () => {
    expect(lockedVoice(voices, "fr", "salma", null)?.name).toBe(pickBrowserVoice(voices, "fr", "salma")?.name);
  });
  it("garde la voix mémorisée même si une « meilleure » apparaît", () => {
    expect(lockedVoice([...voices, V("Microsoft Vivienne Online (Natural)", "fr-FR")], "fr", "salma", "Google français")?.name).toBe("Google français");
  });
  it("même résultat à chaque appel (aucun changement en cours de cursus)", () => {
    const first = lockedVoice(voices, "fr", "amine", null)!;
    for (let i = 0; i < 20; i++) expect(lockedVoice(voices, "fr", "amine", first.voiceURI)).toBe(first);
  });
  it("si la voix mémorisée a disparu, en reprend une", () => {
    expect(lockedVoice(voices, "ar", "amine", "absente")?.name).toBe("Maged");
  });
});
