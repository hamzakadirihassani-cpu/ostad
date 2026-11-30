"use client";
/**
 * Professeurs illustrés (vectoriel) animés en temps réel : lèvres synchronisées sur la voix
 * (visèmes recalés sur les mots prononcés), clignements, regard, sourcils, tête, respiration ;
 * états écoute / réflexion / parole. Style illustré volontaire : chaleureux, clairement « IA »,
 * sans effet inquiétant. 100 % navigateur, aucune image ni vidéo à télécharger.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { FaceMotion, type AvatarState, type FaceParams } from "@/lib/avatar/motion";
import { LipSync } from "@/lib/avatar/visemes";

export interface TalkingAvatarHandle {
  speakStart(text: string, rate?: number): void;
  /** Voix neuronale : durée réelle + niveau sonore instantané (0..1) pour ouvrir la bouche au bon moment. */
  speakTimed(text: string, durationMs: number, level: () => number): void;
  boundary(charIndex: number): void;
  speakEnd(): void;
}
export type TeacherId = "amine" | "salma";

const LOOK = {
  amine: { bg: "#d7efe9", skin: "#e2a97e", shade: "#c98b62", hair: "#2b1d16", top: "#24324a", collar: "#a9c3e0", lip: "#a5584a", iris: "#5a3b22" },
  salma: { bg: "#fde7d6", skin: "#efbd98", shade: "#d99c76", hair: "#3a2318", top: "#d9c3a5", collar: "#fbf5ea", lip: "#c4596a", iris: "#4b2e1c" },
} as const;

/** Géométrie de la bouche à partir des paramètres (exportée pour les tests). */
export function mouthGeometry(p: Pick<FaceParams, "jaw" | "wide" | "round" | "smile">) {
  const open = Math.max(0, p.jaw);
  const press = Math.max(0, -p.jaw);
  const cx = 120, cy = 160;
  const half = 15 + p.wide * 4 - p.round * 6 + p.smile * 2;
  const h = open * 15 + p.round * 2.5;
  const cornerY = cy - p.smile * 3 - 1;
  const up = cy - 1.5 - h * 0.18 + p.round * 1.2;
  const low = cy + 2 + h + p.smile * 1.5 - press * 2;
  const L = cx - half, R = cx + half;
  const inner = `M${L} ${cornerY} Q${cx} ${up - 3} ${R} ${cornerY} Q${cx} ${low + 4} ${L} ${cornerY}Z`;
  const upperLip = `M${L - 1} ${cornerY} Q${cx - half / 2} ${up - 4.5} ${cx} ${up - 2.5} Q${cx + half / 2} ${up - 4.5} ${R + 1} ${cornerY}`;
  const lowerLip = `M${L} ${cornerY + 0.5} Q${cx} ${low + 5.5 + press} ${R} ${cornerY + 0.5}`;
  return { inner, upperLip, lowerLip, h, half, cx, up, low, closed: h < 1.2 };
}

export const TalkingAvatar = forwardRef<TalkingAvatarHandle, { name: TeacherId; state: AvatarState; size?: number; label: string }>(
  function TalkingAvatar({ name, state, size = 220, label }, ref) {
    const c = LOOK[name];
    const motion = useRef(new FaceMotion((Math.random() * 1e9) | 0));
    const lips = useRef(new LipSync());
    const level = useRef<(() => number) | null>(null);
    const stateRef = useRef(state);
    const svg = useRef<SVGSVGElement>(null);
    useEffect(() => { stateRef.current = state; }, [state]);

    useImperativeHandle(ref, () => ({
      speakStart: (text, rate = 1) => { level.current = null; lips.current.start(text, performance.now(), rate); },
      speakTimed: (text, ms, lv) => { level.current = lv; lips.current.startTimed(text, ms, performance.now()); },
      boundary: (i) => lips.current.boundary(i, performance.now()),
      speakEnd: () => { level.current = null; lips.current.end(); },
    }), []);

    useEffect(() => {
      const root = svg.current!;
      const $ = (id: string) => root.querySelector<SVGElement>(`[data-k="${id}"]`)!;
      const head = $("head"), body = $("body"), inner = $("inner"), teeth = $("teeth"), tongue = $("tongue"), uLip = $("ulip"), lLip = $("llip"), line = $("line");
      const lidL = $("lidL"), lidR = $("lidR"), irisL = $("irisL"), irisR = $("irisR"), browL = $("browL"), browR = $("browR"), dots = $("dots");
      let raf = 0, last = performance.now(), breath = 0;
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const m = motion.current;
        m.state = lips.current.speaking ? "speaking" : stateRef.current === "speaking" ? "idle" : stateRef.current;
        const mouth = { ...lips.current.sample(now) };
        const raw = level.current && lips.current.speaking ? level.current() : -1;
        if (raw >= 0) {
          // L'audio commande l'ouverture : bouche fermée pendant les silences, visème pour la forme.
          const lv = Math.min(1, raw * 7);
          mouth.open = mouth.open > 0 ? Math.max(0.12, mouth.open) * (0.25 + lv) : lv < 0.08 ? mouth.open : mouth.open * 0.5;
          if (lv < 0.04) mouth.open = Math.min(mouth.open, 0.03);
        }
        const p = m.update(dt, mouth);
        breath += dt;
        // Tête et corps
        head.setAttribute("transform", `translate(${(p.tx * 1.4).toFixed(2)} ${(p.ty * 1.2).toFixed(2)}) rotate(${(p.rot * 57.3 * 1.6).toFixed(2)} 120 182)`);
        body.setAttribute("transform", `translate(0 ${(Math.sin(breath * 1.6) * 0.8 + Math.sin(breath * 0.37) * 0.5).toFixed(2)})`);
        // Bouche
        const g = mouthGeometry(p);
        inner.setAttribute("d", g.inner); inner.style.opacity = g.closed ? "0" : "1";
        // Haut et bas réels de l'intérieur (milieu des courbes de Bézier quadratiques).
        const cY = 160 - p.smile * 3 - 1, top = (cY + g.up - 3) / 2, bottom = (cY + g.low + 4) / 2;
        teeth.setAttribute("x", String(g.cx - g.half * 0.6)); teeth.setAttribute("y", String(top + 0.4)); teeth.setAttribute("width", String(g.half * 1.2)); teeth.setAttribute("height", String(Math.min(4, Math.max(0, (bottom - top) * 0.35))));
        const ry = Math.max(0.1, (bottom - top) * 0.28);
        tongue.setAttribute("cx", String(g.cx)); tongue.setAttribute("cy", String(bottom - ry * 0.8)); tongue.setAttribute("rx", String(g.half * 0.5)); tongue.setAttribute("ry", String(ry));
        teeth.style.opacity = tongue.style.opacity = g.closed ? "0" : "1";
        uLip.setAttribute("d", g.upperLip); lLip.setAttribute("d", g.lowerLip);
        line.setAttribute("d", `M${g.cx - g.half} ${160 - p.smile * 3 - 1} Q${g.cx} ${163 + p.smile * 2.5} ${g.cx + g.half} ${160 - p.smile * 3 - 1}`);
        line.style.opacity = g.closed ? "1" : "0";
        // Yeux, paupières, sourcils
        const lid = 0.08 + p.blink * 0.92;
        lidL.setAttribute("transform", `translate(0 ${(-10 + lid * 18).toFixed(2)})`);
        lidR.setAttribute("transform", `translate(0 ${(-10 + lid * 18).toFixed(2)})`);
        const gx = p.gazeX * 3.2, gy = p.gazeY * 2.2;
        irisL.setAttribute("transform", `translate(${gx.toFixed(2)} ${gy.toFixed(2)})`);
        irisR.setAttribute("transform", `translate(${gx.toFixed(2)} ${gy.toFixed(2)})`);
        const by = -p.brow * 4;
        browL.setAttribute("transform", `translate(0 ${by.toFixed(2)}) rotate(${(m.state === "thinking" ? -6 : 0) - p.brow * 3} 100 101)`);
        browR.setAttribute("transform", `translate(0 ${(by * (m.state === "thinking" ? 1.4 : 1)).toFixed(2)}) rotate(${(m.state === "thinking" ? 4 : 0) + p.brow * 3} 140 101)`);
        dots.style.opacity = m.state === "thinking" ? "1" : "0";
        root.dataset.jaw = p.jaw.toFixed(3);
        root.dataset.state = m.state;
        root.dataset.frames = String(Number(root.dataset.frames ?? 0) + 1);
        raf = requestAnimationFrame(frame);
      };
      const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
      document.addEventListener("visibilitychange", vis);
      raf = requestAnimationFrame(frame);
      root.dataset.ready = "1";
      return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); };
    }, [name]);

    const eye = (x: number, side: "L" | "R") => (
      <g>
        <clipPath id={`eye${side}-${name}`}><ellipse cx={x} cy={119} rx={9.5} ry={7.5} /></clipPath>
        <ellipse cx={x} cy={119} rx={9.5} ry={7.5} fill="#fff" />
        <g clipPath={`url(#eye${side}-${name})`}>
          <g data-k={`iris${side}`}>
            <circle cx={x} cy={119.5} r={5.6} fill={c.iris} />
            <circle cx={x} cy={119.5} r={2.8} fill="#140c08" />
            <circle cx={x + 1.8} cy={117.6} r={1.5} fill="#fff" />
          </g>
          <rect data-k={`lid${side}`} x={x - 12} y={101} width={24} height={10} fill={c.skin} />
        </g>
        <path d={`M${x - 10} ${118} Q${x} ${110.5} ${x + 10} ${118}`} fill="none" stroke="#2a1a12" strokeWidth={1.6} strokeLinecap="round" />
      </g>
    );

    return (
      <figure style={{ margin: 0, position: "relative", width: size, maxWidth: "100%" }}>
        <svg ref={svg} viewBox="0 0 240 240" role="img" aria-label={label} data-testid="talking-avatar" style={{ width: "100%", display: "block", borderRadius: 24 }}>
          <defs>
            <radialGradient id={`bg-${name}`} cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor={c.bg} /></radialGradient>
            <linearGradient id={`face-${name}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.skin} /><stop offset="1" stopColor={c.shade} stopOpacity={0.35} /></linearGradient>
          </defs>
          <rect width="240" height="240" fill={`url(#bg-${name})`} />
          <g data-k="body">
            {name === "salma" && <path d="M58 150 C50 95 60 70 120 64 C180 70 190 95 182 150 C178 185 168 200 150 205 L90 205 C72 200 62 185 58 150Z" fill={c.hair} />}
            <path d="M28 240 C32 210 60 196 96 192 L144 192 C180 196 208 210 212 240Z" fill={c.top} />
            <path d="M104 172 L136 172 L138 198 Q120 212 102 198Z" fill={c.shade} />
            <path d={name === "amine" ? "M96 192 L120 214 L144 192 L136 186 L120 200 L104 186Z" : "M98 192 L120 222 L142 192 L134 186 L120 206 L106 186Z"} fill={c.collar} />
            {name === "salma" && <path d="M120 222 L120 240" stroke="#c9b08e" strokeWidth="1.5" />}
          </g>
          <g data-k="head">
            <ellipse cx="69" cy="126" rx="8" ry="12" fill={c.shade} />
            <ellipse cx="171" cy="126" rx="8" ry="12" fill={c.shade} />
            <ellipse cx="120" cy="122" rx="51" ry="59" fill={c.skin} />
            <ellipse cx="120" cy="122" rx="51" ry="59" fill={`url(#face-${name})`} opacity="0.5" />
            <ellipse cx="94" cy="142" rx="9" ry="5" fill="#e98b7a" opacity="0.28" />
            <ellipse cx="146" cy="142" rx="9" ry="5" fill="#e98b7a" opacity="0.28" />
            {name === "amine" ? (
              <>
                <path d="M72 128 Q72 168 96 178 Q108 183 120 183 Q132 183 144 178 Q168 168 168 128 Q164 150 152 162 Q140 172 132 170 Q126 167 120 167 Q114 167 108 170 Q100 172 88 162 Q76 150 72 128Z" fill={c.hair} opacity="0.55" />
                <path d="M110 170 Q120 175 130 170 Q126 179 120 180 Q114 179 110 170Z" fill={c.hair} opacity="0.5" />
                <path d="M100 151 Q110 146 120 149 Q130 146 140 151 Q132 153 120 152.5 Q108 153 100 151Z" fill={c.hair} />
                <path d="M68 112 C62 72 84 52 112 54 C120 46 140 48 150 56 C170 60 180 82 172 112 C168 96 160 84 150 82 C142 90 124 88 116 82 C104 90 86 88 78 92 C72 98 70 104 68 112Z" fill={c.hair} />
                {[78, 92, 108, 126, 142, 158].map((x, i) => <circle key={i} cx={x} cy={i % 2 ? 62 : 70} r={9} fill={c.hair} />)}
              </>
            ) : (
              <>
                <circle cx="120" cy="54" r="19" fill={c.hair} />
                <path d="M68 118 C64 76 88 60 120 60 C152 60 176 76 172 118 C166 100 156 90 140 84 C128 94 104 96 88 92 C78 98 72 106 68 118Z" fill={c.hair} />
                <path d="M74 110 C66 130 70 150 64 166" stroke={c.hair} strokeWidth="6" fill="none" strokeLinecap="round" />
                <path d="M166 110 C174 130 170 150 176 166" stroke={c.hair} strokeWidth="6" fill="none" strokeLinecap="round" />
                <circle cx="68" cy="142" r="5" fill="none" stroke="#d4a437" strokeWidth="2" />
                <circle cx="172" cy="142" r="5" fill="none" stroke="#d4a437" strokeWidth="2" />
              </>
            )}
            <g data-k="browL"><path d="M89 103 Q100 97 111 102" stroke={c.hair} strokeWidth={name === "amine" ? 4 : 3} fill="none" strokeLinecap="round" /></g>
            <g data-k="browR"><path d="M129 102 Q140 97 151 103" stroke={c.hair} strokeWidth={name === "amine" ? 4 : 3} fill="none" strokeLinecap="round" /></g>
            {eye(100, "L")}
            {eye(140, "R")}
            {name === "amine" && (
              <g fill="rgba(255,255,255,0.08)" stroke="#2b2b2b" strokeWidth="2.6">
                <rect x="84" y="107" width="32" height="24" rx="8" />
                <rect x="124" y="107" width="32" height="24" rx="8" />
                <path d="M116 117 Q120 114 124 117" fill="none" />
                <path d="M84 115 L71 112 M156 115 L169 112" fill="none" />
              </g>
            )}
            <path d="M114 139 Q120 146 126 139" fill="none" stroke={c.shade} strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="120" cy="136" rx="5.5" ry="4" fill={c.shade} opacity="0.35" />
            {/* bouche */}
            <path data-k="inner" fill="#6b2430" />
            <rect data-k="teeth" rx="1.5" fill="#fff" />
            <ellipse data-k="tongue" fill="#d9707a" />
            <path data-k="ulip" fill="none" stroke={c.lip} strokeWidth={name === "salma" ? 3.4 : 2.6} strokeLinecap="round" />
            <path data-k="llip" fill="none" stroke={c.lip} strokeWidth={name === "salma" ? 3.8 : 2.8} strokeLinecap="round" />
            <path data-k="line" fill="none" stroke={c.lip} strokeWidth={name === "salma" ? 3.6 : 2.8} strokeLinecap="round" />
          </g>
          <g data-k="dots" style={{ transition: "opacity .3s", opacity: 0 }}>
            {[0, 1, 2].map((i) => <circle key={i} cx={186 + i * 12} cy={52 - i * 6} r={3 + i * 1.5} fill="#fff" stroke="#9ca3af" strokeWidth="1.2"><animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin={`${i * 0.2}s`} repeatCount="indefinite" /></circle>)}
          </g>
        </svg>
        <figcaption className="avatar-badge">
          <span className="tag tag-ai">{/[\u0600-\u06FF]/.test(label) ? "ذكاء اصطناعي" : "IA"}</span> {label}
          <span className={`state-dot state-${state}`} aria-label={state} />
        </figcaption>
      </figure>
    );
  },
);
