import Link from "next/link";
/** Ostad : personnage volontairement non humain (identifiable comme IA). */
export function Avatar({ speaking = false, size = 48, label = "Ostad, professeur virtuel (IA)" }: { speaking?: boolean; size?: number; label?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`avatar ${speaking ? "speaking" : ""}`} role="img" aria-label={label}>
      <rect x="4" y="8" width="40" height="34" rx="14" fill="#0f766e" />
      <rect x="9" y="13" width="30" height="24" rx="10" fill="#d7efe9" />
      <circle cx="18" cy="23" r="3" fill="#1f2937" />
      <circle cx="30" cy="23" r="3" fill="#1f2937" />
      <rect className="mouth" x="19" y="29" width="10" height="4" rx="2" fill="#1f2937" />
      <line x1="24" y1="8" x2="24" y2="3" stroke="#0f766e" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 0.5 l1.4 2.6 2.8.4-2 2 .5 2.8-2.7-1.4-2.7 1.4.5-2.8-2-2 2.8-.4z" fill="#f2a541" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand">
      <Avatar size={36} /> Ostad <span className="tag tag-ai">IA</span>
    </Link>
  );
}
