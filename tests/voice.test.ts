import { describe, expect, it } from "vitest";
import { lockedVoice, pickBrowserVoice, premiumVoice, voiceGender } from "@/lib/voice/teacherVoice";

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

describe("genre de la voix", () => {
  const fr = [V("Thomas", "fr-FR"), V("Microsoft Henri Online (Natural) - French", "fr-FR"), V("Amélie", "fr-CA"), V("Audrey", "fr-FR")];
  it("Salma : toujours une voix de femme, même si une voix d'homme est « meilleure »", () => {
    expect(pickBrowserVoice(fr, "fr", "salma")?.name).toBe("Audrey");
  });
  it("Amine : une voix d'homme", () => {
    expect(["Thomas", "Microsoft Henri Online (Natural) - French"]).toContain(pickBrowserVoice(fr, "fr", "amine")?.name);
  });
  it("Salma n'a jamais Thomas, même s'il n'y a que lui", () => {
    expect(pickBrowserVoice([V("Thomas", "fr-FR")], "fr", "salma")).toBeUndefined();
  });
  it("une voix d'homme mémorisée par erreur pour Salma est remplacée", () => {
    expect(lockedVoice(fr, "fr", "salma", "Thomas")?.name).toBe("Audrey");
  });
  it("Android : voix sans nom de personne reconnues", () => {
    expect(voiceGender("fr-fr-x-frc-local")).toBe("f");
    expect(voiceGender("fr-fr-x-frd-network")).toBe("m");
    expect(voiceGender("Microsoft Denise Online (Natural) - French (France)")).toBe("f");
    expect(voiceGender("Google français")).toBe("f");
  });
});

describe("voix premium de l'appareil (gratuite, prioritaire)", () => {
  const list = [V("Microsoft Henri Online (Natural) - French (France)", "fr-FR"), V("Microsoft Denise Online (Natural) - French (France)", "fr-FR"), V("Thomas", "fr-FR"), V("Audrey", "fr-FR")];
  it("Edge : Denise (Natural) pour Salma, Henri (Natural) pour Amine", () => {
    expect(premiumVoice(list, "fr", "salma")?.name).toMatch(/Denise/);
    expect(premiumVoice(list, "fr", "amine")?.name).toMatch(/Henri/);
  });
  it("Android : voix réseau neuronale reconnue ; jamais une voix d'homme pour Salma", () => {
    expect(premiumVoice([V("fr-fr-x-frc-network", "fr-FR")], "fr", "salma")?.name).toBe("fr-fr-x-frc-network");
    expect(premiumVoice([V("fr-fr-x-frd-network", "fr-FR")], "fr", "salma")).toBeUndefined();
  });
  it("pas de voix premium : rien (Piper prend le relais)", () => {
    expect(premiumVoice([V("Thomas", "fr-FR"), V("Audrey", "fr-FR")], "fr", "salma")).toBeUndefined();
  });
});
