"use client";
import { LANG_COOKIE, type UiLang } from "@/lib/i18n";

/** FR / AR / Darija : mémorise la langue (cookie 1 an) et recharge la page dans le bon sens d'écriture. */
export function LangSwitch({ current }: { current: UiLang }) {
  const set = (l: UiLang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    try { localStorage.setItem("ostad.lang", l); } catch {}
    window.location.reload();
  };
  return (
    <div className="lang-switch" role="group" aria-label={current === "fr" ? "Langue" : "اللغة"}>
      {(["fr", "ar", "darija"] as UiLang[]).map((l, i) => (
        <span key={l}>
          {i > 0 && <span className="sep" aria-hidden>/</span>}
          <button type="button" className={current === l ? "on" : ""} aria-pressed={current === l} onClick={() => set(l)}>{{ fr: "FR", ar: "العربية", darija: "الدارجة" }[l]}</button>
        </span>
      ))}
    </div>
  );
}
