"use client";
/**
 * Tableau blanc : rend une scène déclarative (calcul posé, blocs base 10, groupes,
 * partage, fractions…) en SVG animé, révèle la correction étape par étape en
 * synchronisation avec la voix, et offre une couche de dessin libre pour l'enfant.
 */
import { useEffect, useRef, useState } from "react";
import type { Scene, SceneItem } from "@/engine/whiteboard";

const C = { ink: "#1f2937", accent: "#0f766e", sun: "#f2a541", soft: "#d7efe9", muted: "#9ca3af" };

function Column({ a, b, op, focus, result, carries }: { a: number; b: number; op: string; focus?: number; result?: (number | null)[]; carries?: (number | null)[] }) {
  const w = Math.max(String(a).length, String(b).length) + 1;
  const x = (i: number) => 60 + i * 34;
  const fromRight = (c: number) => w - 1 - c; // colonne n° c depuis les unités → index à l'écran
  const row = (n: number, y: number) => String(n).padStart(w, " ").split("").map((d, i) => (
    <text key={i} x={x(i)} y={y} fontSize="34" fontWeight="700" textAnchor="middle" fill={focus !== undefined && i === fromRight(focus) ? "#b45309" : C.ink} data-col={w - 1 - i}>{d.trim()}</text>
  ));
  return (
    <g className="anim-in">
      {focus !== undefined && (
        <rect x={x(fromRight(focus)) - 18} y={36} width={36} height={92} rx={10} fill="#FFB238" opacity="0.35" data-focus={focus}>
          <animate attributeName="opacity" values="0.2;0.45;0.2" dur="1.6s" repeatCount="indefinite" />
        </rect>
      )}
      {(carries ?? []).map((v, c) => v == null ? null : (
        <text key={`c${c}`} x={x(fromRight(c)) + 2} y={30} fontSize="20" fontWeight="800" textAnchor="middle" fill="#dc2626" className="anim-in" data-carry={c}>{v}</text>
      ))}
      {row(a, 70)}
      <text x={x(0) - 4} y={118} fontSize="34" fontWeight="700" textAnchor="middle" fill={C.accent}>{op}</text>
      {row(b, 118)}
      <line x1={x(0) - 22} x2={x(w - 1) + 20} y1={136} y2={136} stroke={C.ink} strokeWidth="3" strokeDasharray="400" style={{ animation: "draw .8s ease both" }} />
      {Array.from({ length: w }).map((_, i) => <rect key={i} x={x(i) - 15} y={146} width={30} height={40} rx={6} fill={focus !== undefined && i === fromRight(focus) ? "#fff7e6" : "none"} stroke={focus !== undefined && i === fromRight(focus) ? "#FFB238" : C.muted} strokeWidth={focus !== undefined && i === fromRight(focus) ? 2.5 : 1} strokeDasharray="4 4" />)}
      {(result ?? []).map((v, c) => v == null ? null : (
        <text key={`r${c}`} x={x(fromRight(c))} y={178} fontSize="30" fontWeight="800" textAnchor="middle" fill="#087F78" className="anim-in" data-result={c}>{v}</text>
      ))}
    </g>
  );
}

function Blocks({ value, x0 }: { value: number; x0: number }) {
  const tens = Math.floor(value / 10), units = value % 10;
  return (
    <g className="anim-in">
      {Array.from({ length: tens }).map((_, i) => <rect key={i} x={x0 + i * 14} y={30} width={10} height={100} rx={2} fill={C.accent} />)}
      {Array.from({ length: units }).map((_, i) => <rect key={i} x={x0 + tens * 14 + 6 + (i % 3) * 12} y={100 - Math.floor(i / 3) * 12} width={10} height={10} rx={2} fill={C.sun} />)}
      <text x={x0} y={160} fontSize="26" fontWeight="700" fill={C.ink}>{value}</text>
    </g>
  );
}

type BLang = "fr" | "ar" | "darija";
const TITLE_AR: Record<string, string> = { Comparer: "المقارنة", Compter: "العد", "Dizaine et unités": "عشرة ووحدات", Fraction: "الكسر", "Multiplication posée": "الضرب العمودي", Partage: "التوزيع", "Tableau de numération": "جدول العد", "Addition posée": "الجمع العمودي", "Soustraction posée": "الطرح العمودي", Tableau: "السبورة" };
/** Titre du tableau dans la langue de l'enfant (les titres viennent du moteur, en français). */
export function boardTitle(t: string, lang: BLang) {
  if (lang === "fr") return t;
  return TITLE_AR[t] ?? t.replace(/ : table de (\d+)$/, " : جدول $1");
}

function Item({ it, idx, lang }: { it: SceneItem; idx: number; lang: BLang }) {
  switch (it.type) {
    case "column": return <Column {...it} />;
    case "blocks": return <Blocks value={it.value} x0={20 + idx * 220} />;
    case "place_value": {
      const [c, d, u] = String(it.value).padStart(3, "0").split("");
      return (
        <g className="anim-in">
          {[[lang === "fr" ? "centaines" : "المئات", c, C.accent], [lang === "fr" ? "dizaines" : "العشرات", d, C.sun], [lang === "fr" ? "unités" : "الوحدات", u, "#7c3aed"]].map(([l, v, col], i) => (
            <g key={i}>
              <rect x={30 + i * 110} y={40} width={100} height={110} rx={12} fill="#fff" stroke={col as string} strokeWidth="3" />
              <text x={80 + i * 110} y={64} fontSize="14" textAnchor="middle" fill={C.muted}>{l}</text>
              <text x={80 + i * 110} y={125} fontSize="48" fontWeight="800" textAnchor="middle" fill={col as string}>{v}</text>
            </g>
          ))}
        </g>
      );
    }
    case "groups": return (
      <g>
        {Array.from({ length: it.groups }).map((_, g) => (
          <g key={g} className="anim-in" style={{ animationDelay: `${g * 0.25}s` }}>
            <rect x={20 + g * 78} y={40} width={70} height={90} rx={16} fill={C.soft} />
            {Array.from({ length: it.size }).map((_, i) => <circle key={i} cx={38 + g * 78 + (i % 2) * 22} cy={60 + Math.floor(i / 2) * 22} r={8} fill={C.accent} />)}
          </g>
        ))}
      </g>
    );
    case "array": return (
      <g className="anim-in">
        {Array.from({ length: it.rows }).map((_, r) => Array.from({ length: it.cols }).map((_, c) => (
          <circle key={`${r}-${c}`} cx={40 + c * 26} cy={40 + r * 26} r={9} fill={r % 2 ? C.sun : C.accent} />
        )))}
        <text x={40} y={60 + it.rows * 26} fontSize="16" fill={C.muted}>{lang === "fr" ? `${it.rows} rangées de ${it.cols}` : `${it.rows} صفوف من ${it.cols}`}</text>
      </g>
    );
    case "share": {
      const shown = Math.min(it.total, 60);
      return (
        <g>
          {Array.from({ length: it.people }).map((_, p) => (
            <g key={p}>
              <circle cx={50 + p * (360 / it.people)} cy={150} r={18} fill={C.soft} stroke={C.accent} strokeWidth="2" />
              <text x={50 + p * (360 / it.people)} y={156} fontSize="16" textAnchor="middle">🙂</text>
            </g>
          ))}
          {Array.from({ length: shown }).map((_, i) => (
            <circle key={i} className="anim-in" style={{ animationDelay: `${i * 0.04}s` }} cx={30 + (i % 15) * 26} cy={34 + Math.floor(i / 15) * 22} r={8} fill={C.sun} />
          ))}
        </g>
      );
    }
    case "fraction_bar": {
      const w = 360 / it.den;
      return (
        <g className="anim-in">
          {Array.from({ length: it.den }).map((_, i) => <rect key={i} x={30 + i * w} y={60} width={w} height={70} fill={i < it.num ? C.sun : "#fff"} stroke={C.ink} strokeWidth="2" />)}
        </g>
      );
    }
    case "text": return <text x={20} y={60} fontSize="24">{it.text}</text>;
    case "lines": return (
      <g className="anim-in">
        {it.lines.map((l, i) => (
          <g key={i}>
            {l.tone === "focus" && <rect x={24} y={36 + i * 44} width={372} height={38} rx={10} fill="#FFB238" opacity="0.3" data-focus="line" />}
            <text x={40} y={63 + i * 44} fontSize="24" fontWeight="800" fill={l.tone === "ok" ? "#087F78" : l.tone === "no" ? "#94a3b8" : C.ink} data-line={i}>{lang !== "fr" && l.ar ? l.ar : l.text}</text>
          </g>
        ))}
      </g>
    );
    case "objects": {
      // Disposition par rangées de 5 (≤ 10) ou de 10 (dizaine visible) ; second groupe après « + ».
      const total = it.count + (it.plus ?? 0);
      const perRow = total > 10 ? 10 : 5;
      const size = total > 10 ? 34 : 44;
      const cells: { x: number; y: number; crossed: boolean; second: boolean }[] = [];
      const place = (n: number, x0: number, second: boolean, offset: number) => {
        for (let i = 0; i < n; i++) cells.push({ x: x0 + (i % perRow) * (size + 4), y: 40 + Math.floor(i / perRow) * (size + 10), crossed: !second && it.crossed !== undefined && i >= n - it.crossed, second: second || offset < 0 });
      };
      const w = (n: number) => Math.min(n, perRow) * (size + 4);
      if (it.plus) {
        const x0 = Math.max(10, (420 - (w(it.count) + 40 + w(it.plus))) / 2);
        place(it.count, x0, false, 0);
        place(it.plus, x0 + w(it.count) + 40, true, 0);
      } else place(it.count, Math.max(10, (420 - w(total)) / 2), false, 0);
      return (
        <g>
          {it.plus ? <text x={Math.max(10, (420 - (w(it.count) + 40 + w(it.plus))) / 2) + w(it.count) + 12} y={40 + size * 0.75} fontSize="30" fontWeight="800" fill={C.accent}>+</text> : null}
          {cells.map((c, i) => (
            <g key={i} className="anim-in" style={{ animationDelay: `${i * 0.06}s` }} data-obj={c.crossed ? undefined : "1"} data-crossed={c.crossed ? "1" : undefined}>
              <rect x={c.x - 2} y={c.y - 2} width={size} height={size} rx={10} fill={c.second ? "#fdf0d9" : "#eef6f4"} />
              <text x={c.x + size / 2 - 2} y={c.y + size * 0.72} fontSize={size * 0.68} textAnchor="middle" opacity={c.crossed ? 0.35 : 1}>{it.emoji}</text>
              {c.crossed && <path d={`M${c.x + 2} ${c.y + 2} L${c.x + size - 6} ${c.y + size - 6} M${c.x + size - 6} ${c.y + 2} L${c.x + 2} ${c.y + size - 6}`} stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />}
            </g>
          ))}
        </g>
      );
    }
  }
}

export function Whiteboard({ scene, steps, activeStep, lang = "fr" }: { scene: Scene | null; steps: string[]; activeStep: number; lang?: BLang }) {
  const L = (fr: string, ar: string) => (lang === "fr" ? fr : ar);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [penOn, setPenOn] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ro = new ResizeObserver(() => { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; });
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { clear(); }, [scene]);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [(e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio] as const;
  };
  const clear = () => { const c = canvas.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); };

  return (
    <div className="board" aria-label={L("Tableau blanc", "السبورة")}>
      <div className="board-title">{boardTitle(scene?.title ?? "Tableau", lang)}</div>
      <svg className="scene" viewBox="0 0 420 240" preserveAspectRatio="xMidYMid meet" aria-hidden>
        {scene?.items.map((it, i) => <Item key={`${scene.title}-${i}`} it={it} idx={i} lang={lang} />)}
      </svg>
      <canvas
        ref={canvas}
        style={{ pointerEvents: penOn ? "auto" : "none" }}
        onPointerDown={(e) => { setDrawing(true); const ctx = canvas.current!.getContext("2d")!; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); }}
        onPointerMove={(e) => { if (!drawing) return; const ctx = canvas.current!.getContext("2d")!; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.strokeStyle = "#7c3aed"; ctx.lineWidth = 4 * devicePixelRatio; ctx.lineCap = "round"; ctx.stroke(); }}
        onPointerUp={() => setDrawing(false)}
        onPointerLeave={() => setDrawing(false)}
      />
      {steps.length > 0 && (
        <div className="steps" aria-live="polite">
          {steps.slice(0, activeStep + 1).map((s, i) => <div key={i} className="step" dir="auto"><bdi>{s}</bdi></div>)}
        </div>
      )}
      <div className="board-tools">
        <button className={`btn ${penOn ? "btn-sun" : ""}`} onClick={() => setPenOn(!penOn)} aria-pressed={penOn}>✏️ {penOn ? L("Dessin activé", "الرسم مفعل") : L("Dessiner", "ارسم")}</button>
        <button className="btn" onClick={clear} aria-label={L("Effacer le dessin", "امسح الرسم")}>🧽</button>
      </div>
    </div>
  );
}
