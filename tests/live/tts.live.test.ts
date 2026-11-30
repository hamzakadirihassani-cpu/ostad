/** Voix neuronale RÉELLE (quota gratuit réparti) : LIVE=1 npx vitest run --config vitest.live.config.ts tests/live/tts.live.test.ts */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { synthesize, ttsEnabled } from "@/lib/ai/tts";

process.env.OSTAD_TTS_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), "tts-live-"));
describe.runIf(process.env.LIVE === "1" && ttsEnabled())("voix neuronale réelle", () => {
  const cases: [string, "amine" | "salma"][] = [
    ["Bravo ! Tu as compté chaque pomme une par une, c'est exactement comme ça qu'on fait.", "salma"],
    ["Pas tout à fait. Regarde bien les unités : combien font cinq fois huit ?", "amine"],
    ["أحسنت! لقد عددت كل تفاحة واحدة بواحدة.", "salma"],
    ["ماشي مشكل، يالله نشوفو الوحدات مع بعض.", "amine"],
  ];
  for (const [text, teacher] of cases) it(`${teacher} : ${text.slice(0, 40)}`, async () => {
    const r = await synthesize(text, teacher);
    const sec = (r.wav.length - 44) / 48000;
    console.log(JSON.stringify({ teacher, model: r.model, ms: r.ms, seconds: Number(sec.toFixed(1)) }));
    fs.writeFileSync(path.join(process.env.OUT_DIR ?? os.tmpdir(), `tts-${teacher}-${cases.findIndex((c) => c[0] === text)}.wav`), r.wav);
    expect(r.wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(sec).toBeGreaterThan(1);
  }, 40000);
});
