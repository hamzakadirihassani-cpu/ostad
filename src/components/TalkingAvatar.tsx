"use client";
/**
 * Avatar parlant : photo animée en temps réel par déformation de maillage (WebGL),
 * bouche synchronisée sur la voix (visèmes recalés sur les mots prononcés),
 * clignements, regard, sourcils, tête ; états écoute / réflexion / parole.
 * 100 % navigateur : aucun coût serveur, aucune vidéo.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { deform, type AvatarMesh } from "@/lib/avatar/deform";
import { FaceMotion, type AvatarState } from "@/lib/avatar/motion";
import { LipSync } from "@/lib/avatar/visemes";

export interface TalkingAvatarHandle {
  speakStart(text: string, rate?: number): void;
  boundary(charIndex: number): void;
  speakEnd(): void;
}

const VS = `attribute vec2 p; attribute vec2 uv; uniform vec2 s; varying vec2 v;
void main(){ v = uv; gl_Position = vec4(p.x / s.x * 2.0 - 1.0, 1.0 - p.y / s.y * 2.0, 0.0, 1.0); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D t; uniform vec4 c; uniform float useC;
void main(){ gl_FragColor = mix(texture2D(t, v), c, useC); }`;

export const TalkingAvatar = forwardRef<TalkingAvatarHandle, { name: "amine" | "salma"; state: AvatarState; size?: number; label: string }>(
  function TalkingAvatar({ name, state, size = 240, label }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const motion = useRef(new FaceMotion((Math.random() * 1e9) | 0));
    const lips = useRef(new LipSync());
    const [failed, setFailed] = useState(false);

    useImperativeHandle(ref, () => ({
      speakStart: (text, rate = 1) => lips.current.start(text, performance.now(), rate),
      boundary: (i) => lips.current.boundary(i, performance.now()),
      speakEnd: () => lips.current.end(),
    }), []);

    const stateRef = useRef(state);
    useEffect(() => { stateRef.current = state; }, [state]);

    useEffect(() => {
      let raf = 0, stop = false;
      const c = canvas.current!;
      const gl = c.getContext("webgl", { premultipliedAlpha: false, antialias: true });
      if (!gl) { setFailed(true); return; }
      const img = new Image();
      img.src = `/avatars/${name}.webp`;
      Promise.all([fetch(`/avatars/${name}.json`).then((r) => r.json() as Promise<AvatarMesh>), img.decode()]).then(([mesh]) => {
        if (stop) return;
        const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
        const prog = gl.createProgram()!;
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFailed(true); return; }
        gl.useProgram(prog);
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const aP = gl.getAttribLocation(prog, "p"), aUV = gl.getAttribLocation(prog, "uv");
        const uC = gl.getUniformLocation(prog, "c"), uUseC = gl.getUniformLocation(prog, "useC");
        gl.uniform2f(gl.getUniformLocation(prog, "s"), mesh.w, mesh.h);
        const n = mesh.pos.length / 2;
        // Maillage principal
        const uv = new Float32Array(mesh.pos.map((v, i) => v / (i % 2 ? mesh.h : mesh.w)));
        const posBuf = gl.createBuffer(), uvBuf = gl.createBuffer(), idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.tri), gl.STATIC_DRAW);
        const out = new Float32Array(n * 2);
        // Cavité buccale (éventail sur la lèvre intérieure) et bande des dents (suit la lèvre supérieure).
        const cavBuf = gl.createBuffer();
        const cav = new Float32Array((mesh.inner.length + 2) * 2);
        const bandN = mesh.bandUp.length;
        const bandPos = new Float32Array(bandN * 4), bandUV = new Float32Array(bandN * 4);
        mesh.bandUp.forEach((u, i) => {
          const l = mesh.bandLow[i];
          bandUV.set([mesh.pos[2 * u] / mesh.w, mesh.pos[2 * u + 1] / mesh.h, mesh.pos[2 * l] / mesh.w, mesh.pos[2 * l + 1] / mesh.h], i * 4);
        });
        const bandPosBuf = gl.createBuffer(), bandUVBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, bandUVBuf); gl.bufferData(gl.ARRAY_BUFFER, bandUV, gl.STATIC_DRAW);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
        gl.viewport(0, 0, c.width, c.height);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        const attr = (buf: WebGLBuffer | null, loc: number) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); };

        let last = performance.now();
        const frame = (now: number) => {
          if (stop) return;
          const dt = Math.min(0.05, (now - last) / 1000); last = now;
          const mouth = lips.current.sample(now);
          motion.current.state = lips.current.speaking ? "speaking" : stateRef.current === "speaking" ? "idle" : stateRef.current;
          const p = motion.current.update(dt, mouth);
          deform(mesh, p, out);
          gl.clearColor(0.98, 0.97, 0.94, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          // 1. cavité
          let cx = 0, cy = 0;
          mesh.inner.forEach((k) => { cx += out[2 * k]; cy += out[2 * k + 1]; });
          cav[0] = cx / mesh.inner.length; cav[1] = cy / mesh.inner.length;
          mesh.inner.forEach((k, i) => { cav[2 + 2 * i] = out[2 * k]; cav[3 + 2 * i] = out[2 * k + 1]; });
          cav[cav.length - 2] = cav[2]; cav[cav.length - 1] = cav[3];
          gl.bindBuffer(gl.ARRAY_BUFFER, cavBuf); gl.bufferData(gl.ARRAY_BUFFER, cav, gl.DYNAMIC_DRAW);
          attr(cavBuf, aP); attr(uvBuf, aUV);
          gl.uniform4f(uC, 0.3, 0.11, 0.11, 1); gl.uniform1f(uUseC, 1);
          gl.drawArrays(gl.TRIANGLE_FAN, 0, cav.length / 2);
          // 2. dents (bande texturée attachée à la lèvre supérieure)
          mesh.bandUp.forEach((u, i) => {
            const l = mesh.bandLow[i];
            const x = out[2 * u], y = out[2 * u + 1];
            bandPos.set([x, y, x + mesh.pos[2 * l] - mesh.pos[2 * u], y + mesh.pos[2 * l + 1] - mesh.pos[2 * u + 1]], i * 4);
          });
          gl.bindBuffer(gl.ARRAY_BUFFER, bandPosBuf); gl.bufferData(gl.ARRAY_BUFFER, bandPos, gl.DYNAMIC_DRAW);
          attr(bandPosBuf, aP); attr(bandUVBuf, aUV);
          gl.uniform1f(uUseC, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, bandN * 2);
          // 3. visage et décor déformés
          gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
          attr(posBuf, aP); attr(uvBuf, aUV);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
          gl.drawElements(gl.TRIANGLES, mesh.tri.length, gl.UNSIGNED_SHORT, 0);
          c.dataset.frames = String(Number(c.dataset.frames ?? 0) + 1);
          c.dataset.jaw = p.jaw.toFixed(3);
          c.dataset.state = motion.current.state;
          raf = requestAnimationFrame(frame);
        };
        // Économie de ressources : pause quand l'onglet est caché.
        const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } };
        document.addEventListener("visibilitychange", vis);
        raf = requestAnimationFrame(frame);
        c.dataset.ready = "1";
        (c as HTMLCanvasElement & { _cleanup?: () => void })._cleanup = () => document.removeEventListener("visibilitychange", vis);
      }).catch(() => setFailed(true));
      return () => { stop = true; cancelAnimationFrame(raf); (c as HTMLCanvasElement & { _cleanup?: () => void })._cleanup?.(); };
    }, [name, size]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
      <figure style={{ margin: 0, position: "relative", width: size, maxWidth: "100%" }}>
        {failed
          ? <img src={`/avatars/${name}.webp`} alt={label} width={size} height={size} style={{ borderRadius: 20, width: "100%", height: "auto" }} />
          : <canvas ref={canvas} role="img" aria-label={label} style={{ width: "100%", aspectRatio: "1", borderRadius: 20, display: "block" }} data-testid="talking-avatar" />}
        <figcaption className="avatar-badge">
          <span className="tag tag-ai">IA</span> {label}
          <span className={`state-dot state-${state}`} aria-label={state} />
        </figcaption>
      </figure>
    );
  },
);
