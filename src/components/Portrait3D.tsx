"use client";
/**
 * Portrait 3D animé (personnages des maquettes) — « alternative légère » prévue par la charte :
 * respiration, micro-mouvements de tête non répétitifs, rythme de parole synchronisé sur la voix
 * (visèmes recalés sur les mots, ou niveau sonore réel de la voix neuronale), ondes sonores, halo
 * d'écoute, bulle de réflexion. Même interface que TalkingAvatar (bascule « visage animé »).
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { FaceMotion, type AvatarState } from "@/lib/avatar/motion";
import { LipSync } from "@/lib/avatar/visemes";
import type { TalkingAvatarHandle, TeacherId } from "./TalkingAvatar";

export const PORTRAITS: Record<TeacherId, string> = { salma: "/img/salma.webp", amine: "/img/amine.webp" };

export const Portrait3D = forwardRef<TalkingAvatarHandle, { name: TeacherId; state: AvatarState; label: string; className?: string }>(
  function Portrait3D({ name, state, label, className }, ref) {
    const root = useRef<HTMLDivElement>(null);
    const img = useRef<HTMLImageElement>(null);
    const bars = useRef<HTMLElement[]>([]);
    const motion = useRef(new FaceMotion((Math.random() * 1e9) | 0));
    const lips = useRef(new LipSync());
    const level = useRef<(() => number) | null>(null);
    const stateRef = useRef(state);
    useEffect(() => { stateRef.current = state; }, [state]);

    useImperativeHandle(ref, () => ({
      speakStart: (text, rate = 1) => { level.current = null; lips.current.start(text, performance.now(), rate); },
      speakTimed: (text, ms, lv) => { level.current = lv; lips.current.startTimed(text, ms, performance.now()); },
      boundary: (i) => lips.current.boundary(i, performance.now()),
      speakEnd: () => { level.current = null; lips.current.end(); },
    }), []);

    useEffect(() => {
      let raf = 0, last = performance.now(), t = 0, energy = 0;
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        const m = motion.current;
        const speaking = lips.current.speaking;
        m.state = speaking ? "speaking" : stateRef.current === "speaking" ? "idle" : stateRef.current;
        const mouth = lips.current.sample(now);
        const raw = level.current && speaking ? level.current() : -1;
        const target = speaking ? (raw >= 0 ? Math.min(1, raw * 7) : Math.max(0, mouth.open)) : 0;
        energy += (target - energy) * (1 - Math.exp(-18 * dt));
        const p = m.update(dt, mouth);
        const breath = Math.sin(t * 1.5) * 0.004 + Math.sin(t * 0.41) * 0.002;
        const bob = energy * 0.012;
        const lean = m.state === "listening" ? 0.012 : 0;
        if (img.current) img.current.style.transform = `translate(${(p.tx * 0.6).toFixed(2)}px, ${(p.ty * 0.5 - energy * 2).toFixed(2)}px) rotate(${(p.rot * 30).toFixed(3)}deg) scale(${(1.02 + breath + bob + lean).toFixed(4)})`;
        bars.current.forEach((b, i) => { if (b) b.style.height = `${4 + energy * (10 + 10 * Math.abs(Math.sin(t * 9 + i * 1.7)))}px`; });
        if (root.current) { root.current.dataset.state = m.state; root.current.dataset.jaw = (speaking ? Math.max(0.001, energy) : 0).toFixed(3); root.current.dataset.frames = String(Number(root.current.dataset.frames ?? 0) + 1); }
        raf = requestAnimationFrame(frame);
      };
      const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
      document.addEventListener("visibilitychange", vis);
      raf = requestAnimationFrame(frame);
      if (root.current) root.current.dataset.ready = "1";
      return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); };
    }, []);

    return (
      <div ref={root} className={`portrait ${className ?? ""}`} data-testid="talking-avatar" role="img" aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} src={PORTRAITS[name]} alt="" draggable={false} />
        <div className="halo" />
        <div className="think" aria-hidden>…</div>
        <div className="wave" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} ref={(el) => { if (el) bars.current[i] = el; }} />)}</div>
      </div>
    );
  },
);
