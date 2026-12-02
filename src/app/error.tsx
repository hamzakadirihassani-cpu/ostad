"use client";
import Link from "next/link";
import { useEffect } from "react";

/** Erreur inattendue : page lisible en français et en arabe, avec un bouton pour réessayer. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="wrap" style={{ textAlign: "center", padding: "60px 16px" }}>
      <h1>Oups, un petit souci technique</h1>
      <p className="muted">Réessaie dans un instant. — حدث خلل تقني بسيط، حاول مرة أخرى بعد لحظة.</p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <button className="btn btn-gold" onClick={() => reset()}>Réessayer · أعد المحاولة</button>
        <Link className="btn" href="/">Accueil · الرئيسية</Link>
      </div>
    </main>
  );
}
