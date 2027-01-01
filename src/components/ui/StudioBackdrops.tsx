"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ============================================================================
   1. STUDIO LIQUID VEIL (Exact Wats Studio WebGL2 Cool-Silver Silk Backdrop)
   2-pass domain-warped liquid metallic veil with smooth pointer drag,
   specular lighting, subtle film grain, and obsidian veil scrim.
   ============================================================================ */

const SILK_VERT = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const SILK_FRAG = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uDrag;
uniform float uTouch;
uniform float uIntro;

out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = rot * p * 1.92 + vec2(0.19, -0.23);
    amp *= 0.50;
  }
  return sum;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float silkField(vec2 p, float t) {
  vec2 q = vec2(
    fbm(p * 1.15 + vec2(t * 0.22, -t * 0.14)),
    fbm(p * 1.15 + vec2(-t * 0.16 + 2.7, t * 0.20 + 1.3))
  );
  vec2 r = vec2(
    fbm(p * 1.42 + 2.15 * q + vec2(1.7, 9.2) + t * 0.10),
    fbm(p * 1.42 + 2.15 * q + vec2(8.3, 2.8) - t * 0.09)
  );
  float f = fbm(p * 1.02 + 1.9 * r);
  float ribbon = sin(p.x * 2.1 - p.y * 1.35 + f * 5.0 - t * 0.4) * 0.5 + 0.5;
  return clamp(mix(f, ribbon * f * 1.42, 0.55), 0.0, 1.0);
}

float smootherstep(float edge, float x) {
  float k = clamp(x / max(edge, 0.0001), 0.0, 1.0);
  return k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv * 2.0 - 1.0) * vec2(aspect, 1.0);

  vec2 ptr = (uMouse * 2.0 - 1.0) * vec2(aspect, 1.0);
  vec2 offset = p - ptr;
  float touch = uTouch * exp(-dot(offset, offset) / 0.22);
  p = ptr + rot2(touch * 0.55) * offset;
  p -= uDrag * touch * 0.35;

  float t = uTime;
  p = rot2(0.06 * sin(t * 0.16)) * p * 0.90;

  float eps = 0.012;
  float base = silkField(p, t);
  float hx = silkField(p + vec2(eps, 0.0), t);
  float hy = silkField(p + vec2(0.0, eps), t);

  vec3 normal = normalize(vec3((base - hx) * 7.8, (base - hy) * 7.8, 1.0));
  vec2 lightPos = mix(vec2(0.32 * aspect, 0.45), ptr, uTouch * 0.65);
  vec3 toLight = normalize(vec3(lightPos - p, 0.9));
  vec3 halfVec = normalize(toLight + vec3(0.0, 0.0, 1.0));

  float specular = pow(max(dot(normal, halfVec), 0.0), 38.0) * smoothstep(0.14, 0.74, base);
  float energy = pow(base, 2.15) * (0.78 + touch * 0.42) * uIntro;

  // Exact Wats Studio metallic slate-silver palette [0.3916, 0.4452, 0.5173]
  vec3 steelColor = vec3(0.3916, 0.4452, 0.5173);
  vec3 light = steelColor * energy * 0.92;
  light += steelColor * energy * energy * 0.35;
  vec3 gleam = mix(steelColor * 2.0, vec3(1.0), 0.55);
  light += gleam * specular * 0.38 * uIntro;

  float mask =
    smootherstep(0.10, uv.x) *
    smootherstep(0.10, 1.0 - uv.x) *
    smootherstep(0.12, uv.y) *
    smootherstep(0.10, 1.0 - uv.y);

  float grain = (hash(gl_FragCoord.xy + fract(t * 7.31) * 113.0) - 0.5) * 0.02;
  vec3 col = 1.0 - exp(-light);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  col = clamp(col + grain * energy, 0.0, 1.0) * mask * 0.88;

  outColor = vec4(col, 1.0);
}`;

function compileShader(
  gl: WebGL2RenderingContext | WebGLRenderingContext,
  type: number,
  source: string
) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function StudioLiquidVeil({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || typeof window === "undefined") return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, SILK_VERT);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, SILK_FRAG);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "uResolution");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uDrag = gl.getUniformLocation(program, "uDrag");
    const uTouch = gl.getUniformLocation(program, "uTouch");
    const uIntro = gl.getUniformLocation(program, "uIntro");

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let lastTs = 0;
    let visible = true;

    const target = { x: 0.5, y: 0.5, inside: false };
    const state = {
      clock: 0,
      intro: reducedMotion ? 1 : 0,
      mx: 0.5,
      my: 0.5,
      dragX: 0,
      dragY: 0,
      touch: 0,
    };

    const draw = () => {
      const smoothIntro =
        state.intro *
        state.intro *
        state.intro *
        (state.intro * (state.intro * 6 - 15) + 10);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, state.clock);
      gl.uniform2f(uMouse, state.mx, 1 - state.my);
      gl.uniform2f(uDrag, state.dragX, -state.dragY);
      gl.uniform1f(uTouch, state.touch);
      gl.uniform1f(uIntro, smoothIntro);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      const scale = Math.min(1, 960 / Math.max(w, 1));
      canvas.width = Math.max(1, Math.round(w * dpr * scale));
      canvas.height = Math.max(1, Math.round(h * dpr * scale));
      draw();
    };

    const tick = (ts: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      if (!reducedMotion) {
        state.clock += dt * 0.36;
        if (state.intro < 1) {
          state.intro = Math.min(1, state.intro + dt / 1.7);
        }
      }

      const active = target.inside && !reducedMotion;
      const lerp = 1 - Math.exp(-dt * 8.5);
      const prevX = state.mx;
      const prevY = state.my;
      state.mx += (target.x - state.mx) * lerp;
      state.my += (target.y - state.my) * lerp;

      const vx = Math.max(
        -1.4,
        Math.min(1.4, ((state.mx - prevX) / Math.max(dt, 0.001)) * 0.12)
      );
      const vy = Math.max(
        -1.4,
        Math.min(1.4, ((state.my - prevY) / Math.max(dt, 0.001)) * 0.12)
      );
      const dragLerp = 1 - Math.exp(-dt * 5);
      state.dragX += (vx - state.dragX) * dragLerp;
      state.dragY += (vy - state.dragY) * dragLerp;
      state.touch +=
        ((active ? 1 : 0) - state.touch) *
        (1 - Math.exp(-dt * (active ? 3.0 : 1.6)));

      draw();
      if (!reducedMotion) raf = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!raf && visible && !document.hidden) {
        lastTs = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
      target.inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (target.inside) {
        target.x = x;
        target.y = y;
      }
    };
    const onPointerLeave = () => {
      target.inside = false;
    };
    const onVisibility = () => {
      if (!document.hidden) startLoop();
    };

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            if (visible) startLoop();
          })
        : null;
    io?.observe(container);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    if (!reducedMotion) startLoop();

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave
      );
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteProgram(program);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden bg-black",
        className
      )}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(62% 52% at 24% 48%, rgba(167, 177, 191, 0.08) 0%, rgba(167, 177, 191, 0.025) 45%, transparent 74%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      <div className="studio-veil-scrim" />
    </div>
  );
}

/* ============================================================================
   2. HERO STUDIO MATRIX (Exact Wats Studio `oV` Full-Hero ASCII Emblem + SVG Callouts)
   Renders AngelOfBKM STUDIO's crest as a living shimmering ASCII matrix on the
   right half of desktop (top center on mobile), with radial dot-matrix halo and
   interactive SVG leader lines + glossy `>_` terminal callout tags on hover!
   ============================================================================ */

const ASCII_RAMP = " .:-=+*#%@";

interface MatrixCell {
  x: number;
  y: number;
  charIdx: number;
  color: string;
  seed: number;
}

interface CalloutDef {
  id: string;
  label: string;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
}

interface PositionedCallout extends CalloutDef {
  ax: number;
  ay: number;
  lx: number;
  ly: number;
}

const HERO_CALLOUTS: CalloutDef[] = [
  { id: "uiux", label: "UI/UX & Launcher", ox: -0.32, oy: -0.18, dx: -0.22, dy: -0.22 },
  { id: "discord", label: "7 Phòng Discord", ox: 0.33, oy: -0.18, dx: 0.22, dy: -0.22 },
  { id: "vietqr", label: "Auto VietQR · USD", ox: 0.26, oy: 0.19, dx: 0.26, dy: 0.22 },
  { id: "studio", label: "ANGELOFBKM STUDIO", ox: -0.24, oy: 0.19, dx: -0.24, dy: 0.22 },
];

function TerminalCalloutTag({
  label,
  active,
}: {
  label: string;
  active: boolean;
}) {
  return (
    <span
      className={cn(
        "hero-code-tag studio-gloss inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] font-bold tracking-tight transition-[opacity,transform] duration-300 ease-out",
        active
          ? "translate-y-0 scale-100 opacity-100"
          : "translate-y-1.5 scale-95 opacity-0"
      )}
    >
      <span className="select-none text-[#09090b]/45" aria-hidden="true">
        &gt;_
      </span>
      <span>{label}</span>
      <span
        aria-hidden="true"
        className="inline-block h-[11px] w-[5px] rounded-[1px] bg-[#09090b]/80"
      />
    </span>
  );
}

export function HeroStudioMatrix() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<{
    width: number;
    height: number;
    center: { x: number; y: number };
    frameW: number;
    frameH: number;
    callouts: PositionedCallout[];
  }>({
    width: 0,
    height: 0,
    center: { x: 0, y: 0 },
    frameW: 0,
    frameH: 0,
    callouts: [],
  });
  const [hovered, setHovered] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    if (!hovered) {
      setRevealedCount(0);
      return;
    }
    setRevealedCount(0);
    const timers = HERO_CALLOUTS.map((_, i) =>
      setTimeout(() => setRevealedCount(i + 1), 110 + i * 160)
    );
    return () => timers.forEach(clearTimeout);
  }, [hovered]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || typeof window === "undefined") return;

    let cancelled = false;
    let raf = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let visible = true;
    let imgLoaded = false;

    const hoverState = { hovered: false, amount: 0, sway: 0 };
    let boundsRef: {
      centerX: number;
      centerY: number;
      drawW: number;
      drawH: number;
    } | null = null;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const setHoverFlag = (next: boolean) => {
      if (next !== hoverState.hovered) {
        hoverState.hovered = next;
        setHovered(next);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!boundsRef || reducedMotion) {
        setHoverFlag(false);
        return;
      }
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + boundsRef.centerX;
      const cy = rect.top + boundsRef.centerY;
      const rx = Math.max(1, boundsRef.drawW * 0.46);
      const ry = Math.max(1, boundsRef.drawH * 0.42);
      const nx = (e.clientX - cx) / rx;
      const ny = (e.clientY - cy) / ry;
      setHoverFlag(nx * nx + ny * ny <= 1);
    };
    const onPointerLeave = () => setHoverFlag(false);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);

    const img = new window.Image();
    img.src = "/branding/logo-rounded.png";

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              visible = !!entry?.isIntersecting;
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(wrap);

    const rebuild = () => {
      if (cancelled || !imgLoaded || img.naturalWidth === 0) return;

      const rect = wrap.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cellCss = width < 1024 ? 5 : 7;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Exact Wats Studio responsive placement (desktop right 72%, mobile top center)
      let drawW: number;
      let drawH: number;
      let centerX: number;
      let centerY: number;
      if (width < 1024) {
        const isSmall = width < 640;
        drawW = Math.min(width * 0.72, isSmall ? 245 : 295);
        drawH = drawW;
        centerX = width * 0.5;
        centerY = isSmall ? 185 : 205;
      } else {
        drawW = Math.min(width * 0.34, 460);
        drawH = drawW;
        centerX = width * 0.73;
        centerY = height * 0.51;
      }
      boundsRef = { centerX, centerY, drawW, drawH };

      const cols = Math.max(1, Math.floor(width / cellCss));
      const rows = Math.max(1, Math.floor(height / cellCss));
      const cellPx = Math.round(cellCss * dpr);
      const sx = cols / width;
      const sy = rows / height;

      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;
      const sctx = sample.getContext("2d", { willReadFrequently: true });
      if (!sctx) return;

      const atlas = document.createElement("canvas");
      atlas.width = cellPx * ASCII_RAMP.length;
      atlas.height = cellPx;
      const actx = atlas.getContext("2d");
      if (!actx) return;
      actx.font = `600 ${Math.round((cellCss + 1) * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      actx.textAlign = "center";
      actx.textBaseline = "middle";
      actx.fillStyle = "#ffffff";
      [...ASCII_RAMP].forEach((ch, idx) => {
        if (ch !== " ") {
          actx.fillText(ch, idx * cellPx + cellPx / 2, cellPx / 2 + dpr * 0.25);
        }
      });

      const stamp = document.createElement("canvas");
      stamp.width = cellPx;
      stamp.height = cellPx;
      const stCtx = stamp.getContext("2d");
      if (!stCtx) return;

      const baseLayer = document.createElement("canvas");
      baseLayer.width = canvas.width;
      baseLayer.height = canvas.height;
      const bCtx = baseLayer.getContext("2d");
      if (!bCtx) return;

      const scaledW = drawW * 1.12;
      const scaledH = drawH * 1.12;
      sctx.clearRect(0, 0, cols, rows);
      sctx.drawImage(
        img,
        (centerX - scaledW * 0.5) * sx,
        (centerY - scaledH * 0.5) * sy,
        scaledW * sx,
        scaledH * sy
      );

      const data = sctx.getImageData(0, 0, cols, rows).data;
      const cells: MatrixCell[] = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          if (data[i + 3] < 32) continue;
          const r = Math.min(255, Math.round(data[i] * 1.1 + 18));
          const g = Math.min(255, Math.round(data[i + 1] * 1.06 + 16));
          const b = Math.min(255, Math.round(data[i + 2] * 1.14 + 22));
          const lum = Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
          if (lum < 0.09) continue;
          const charIdx = Math.min(
            ASCII_RAMP.length - 1,
            Math.max(3, Math.floor(lum * ASCII_RAMP.length))
          );
          const color = `rgb(${r},${g},${b})`;

          stCtx.globalCompositeOperation = "copy";
          stCtx.drawImage(
            atlas,
            charIdx * cellPx,
            0,
            cellPx,
            cellPx,
            0,
            0,
            cellPx,
            cellPx
          );
          stCtx.globalCompositeOperation = "source-in";
          stCtx.fillStyle = color;
          stCtx.fillRect(0, 0, cellPx, cellPx);
          bCtx.drawImage(stamp, x * cellPx, y * cellPx);

          cells.push({ x, y, charIdx, color, seed: Math.random() });
        }
      }

      const callouts: PositionedCallout[] = HERO_CALLOUTS.map((c) => {
        const ax = centerX + c.ox * scaledW;
        const ay = centerY + c.oy * scaledH;
        const rawLx = centerX + (c.ox + c.dx) * drawW;
        const rawLy = centerY + (c.oy + c.dy) * drawH;
        return {
          ...c,
          ax,
          ay,
          lx: Math.max(Math.max(520, width * 0.48), Math.min(width - 125, rawLx)),
          ly: Math.max(122, Math.min(height - 46, rawLy)),
        };
      });

      setLayout({
        width,
        height,
        center: { x: centerX, y: centerY },
        frameW: Math.round(drawW * 1.05),
        frameH: Math.round(drawH * 0.95),
        callouts,
      });

      cancelAnimationFrame(raf);
      let step = 0;
      let lastStepTs = 0;
      let lastTs = performance.now();
      const cxPx = centerX * dpr;
      const cyPx = centerY * dpr;

      const render = (s: number) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const amt = hoverState.amount;
        const rot = Math.sin(hoverState.sway * 2.6) * 0.036 * amt;
        const sc = 1 + 0.04 * amt;

        ctx.save();
        ctx.translate(cxPx, cyPx);
        ctx.rotate(rot);
        ctx.scale(sc, sc);
        ctx.translate(-cxPx, -cyPx);
        ctx.drawImage(baseLayer, 0, 0);

        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i];
          const wave = Math.sin(cell.x * 0.25 + cell.y * 0.15 - s * 0.45);
          const threshold = amt > 0.2 ? 0.85 : 0.93;
          if (
            Math.sin(cell.seed * 999 + s * 0.9) <= threshold &&
            !(amt > 0.3 && wave > 0.92)
          ) {
            continue;
          }
          const nextIdx = Math.min(
            ASCII_RAMP.length - 1,
            Math.max(2, cell.charIdx + (s % 2 === 0 ? 1 : -1))
          );
          const px = cell.x * cellPx;
          const py = cell.y * cellPx;
          ctx.clearRect(px, py, cellPx, cellPx);
          stCtx.globalCompositeOperation = "copy";
          stCtx.drawImage(
            atlas,
            nextIdx * cellPx,
            0,
            cellPx,
            cellPx,
            0,
            0,
            cellPx,
            cellPx
          );
          stCtx.globalCompositeOperation = "source-in";
          stCtx.fillStyle =
            amt > 0.3 && wave > 0.85 ? "rgb(255,255,255)" : cell.color;
          stCtx.fillRect(0, 0, cellPx, cellPx);
          ctx.drawImage(stamp, px, py);
        }

        ctx.restore();
      };

      render(0);
      if (reducedMotion) return;

      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        if (!visible || document.hidden) return;

        const targetH = hoverState.hovered ? 1 : 0;
        hoverState.amount +=
          (targetH - hoverState.amount) *
          (1 - Math.exp(-(targetH > hoverState.amount ? 5.2 : 4.6) * dt));
        if (hoverState.amount > 0.002) hoverState.sway += dt;
        else hoverState.sway = 0;

        if (now - lastStepTs >= 110) {
          lastStepTs = now;
          step += 1;
          render(step);
        } else if (hoverState.amount > 0.002) {
          render(step);
        }
      };
      raf = requestAnimationFrame(loop);
    };

    img.onload = () => {
      imgLoaded = true;
      rebuild();
    };
    if (img.complete) {
      imgLoaded = true;
      rebuild();
    }

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(rebuild, 120);
          })
        : null;
    ro?.observe(wrap);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (resizeTimer) clearTimeout(resizeTimer);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
    };
  }, []);

  const maskGradient =
    layout.width > 0 && layout.width < 1024
      ? "linear-gradient(to bottom, black 0%, black 48%, transparent 66%)"
      : "linear-gradient(to bottom, black 0%, black 80%, transparent 100%)";

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      {layout.frameW > 0 && (
        <div
          className="pointer-events-none absolute"
          style={{
            left: `${layout.center.x - layout.frameW / 2}px`,
            top: `${layout.center.y - layout.frameH / 2}px`,
            width: `${layout.frameW}px`,
            height: `${layout.frameH}px`,
          }}
        >
          <div
            className="absolute -inset-10 transition-opacity duration-300"
            style={{
              opacity: hovered ? 0.95 : 0.55,
              background:
                "radial-gradient(62% 58% at 50% 50%, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.02) 48%, transparent 76%)",
            }}
          />
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: hovered ? 0.78 : 0.38,
              backgroundImage:
                "radial-gradient(rgba(255, 255, 255, 0.22) 1px, transparent 1px)",
              backgroundSize: "14px 14px",
              maskImage:
                "radial-gradient(72% 68% at 50% 50%, black 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(72% 68% at 50% 50%, black 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
            }}
          />
        </div>
      )}

      <div
        className="absolute inset-0"
        style={{ maskImage: maskGradient, WebkitMaskImage: maskGradient }}
      >
        <canvas ref={canvasRef} className="relative block h-full w-full" />
      </div>

      {/* Exact Wats Studio SVG Leader Lines + `>_` Terminal Tags on Hover */}
      {layout.width >= 1024 && layout.callouts.length > 0 && (
        <div className="absolute inset-0 hidden lg:block">
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="absolute inset-0"
          >
            {layout.callouts.map((c, idx) => {
              const show = idx < revealedCount;
              return (
                <g key={c.id}>
                  <line
                    x1={c.ax}
                    y1={c.ay}
                    x2={c.lx}
                    y2={c.ly}
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="1"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={show ? 0 : 100}
                    opacity={show ? 0.9 : 0}
                    style={{
                      transition:
                        "stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease",
                    }}
                  />
                  <rect
                    x={c.ax - 2.5}
                    y={c.ay - 2.5}
                    width="5"
                    height="5"
                    fill="#ffffff"
                    stroke="#000000"
                    strokeWidth="1.2"
                    opacity={show ? 1 : 0}
                    style={{ transition: "opacity 240ms ease" }}
                  />
                </g>
              );
            })}
          </svg>
          {layout.callouts.map((c, idx) => (
            <div
              key={c.id}
              style={{
                left: `${c.lx}px`,
                top: `${c.ly}px`,
                transform: "translate(-50%, -50%)",
              }}
              className="absolute"
            >
              <TerminalCalloutTag
                label={c.label}
                active={idx < revealedCount}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. FOOTER HALFTONE WAVE (Exact Wats Studio `KV` 45° WebGL Halftone Wave)
   ============================================================================ */

const HALFTONE_VERT = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const HALFTONE_FRAG = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uMouse;
uniform float uHover;
uniform float uDpr;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
  for (int i = 0; i < 4; i++) {
    sum += amp * noise(p);
    p = rot * p * 1.95 + vec2(0.21, -0.17);
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  vec2 p = vec2(uv.x * aspect * 0.44, uv.y * 1.15);
  float t = uTime * 0.14;

  vec2 delta = (uv - uMouse) * vec2(aspect, 1.0);
  float dist = length(delta);
  float ripple = exp(-dist * 2.8) * uHover * 0.24;

  vec2 warp = vec2(
    fbm(p * 1.45 + vec2(t, -t * 0.65)),
    fbm(p * 1.45 + vec2(-t * 0.55 + 3.1, t * 0.75 + 1.4))
  );

  float field = fbm(p * 1.25 + warp * 1.55 + vec2(t * 0.35, -t * 0.2));
  float diagWave = sin((uv.x * 2.4 - uv.y * 1.35 - t * 1.2) * 3.14159) * 0.24;
  float tone = clamp((field - 0.22) * 1.9 + diagWave + ripple, 0.0, 1.0);
  tone = smoothstep(0.14, 0.86, tone);

  float topEdge = smoothstep(0.98, 0.48, uv.y + (field - 0.5) * 0.16);
  tone *= topEdge;

  float cell = 5.4 * max(uDpr, 1.0);
  float c = 0.70710678;
  mat2 rot45 = mat2(c, -c, c, c);
  vec2 gridCoord = rot45 * gl_FragCoord.xy / cell;
  vec2 cellUv = fract(gridCoord) - 0.5;
  float dotDist = length(cellUv);

  float radius = sqrt(1.0 - tone) * 0.74;
  float aa = 0.9 / cell;
  float inkMask = 1.0 - smoothstep(radius - aa, radius + aa, dotDist);

  vec3 inkColor = vec3(0.0, 0.0, 0.0);
  vec3 paperColor = vec3(0.825, 0.835, 0.812);

  float grain = (hash(gl_FragCoord.xy * 0.5) - 0.5) * 0.026 * (1.0 - inkMask);
  vec3 col = mix(paperColor + grain, inkColor, inkMask);
  col = mix(inkColor, col, smoothstep(1.0, 0.88, uv.y));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export function FooterHalftoneWave({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, HALFTONE_VERT);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, HALFTONE_FRAG);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "uResolution");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uHover = gl.getUniformLocation(program, "uHover");
    const uDpr = gl.getUniformLocation(program, "uDpr");

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let visible = true;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let tx = 0.5;
    let ty = 0.5;
    let mx = 0.5;
    let my = 0.5;
    let th = 0;
    let mh = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              visible = !!entries[0]?.isIntersecting;
            },
            { threshold: 0.02 }
          )
        : null;
    io?.observe(canvas);

    const host = canvas.parentElement ?? canvas;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      ty = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
      th = 1;
    };
    const onLeave = () => {
      th = 0;
    };
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave, { passive: true });

    const render = (sec: number) => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, sec);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uHover, mh);
      gl.uniform1f(uDpr, dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    if (reducedMotion) {
      render(3.2);
      return () => {
        ro?.disconnect();
        io?.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerleave", onLeave);
        gl.deleteBuffer(buf);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      };
    }

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      mx += (tx - mx) * 0.06;
      my += (ty - my) * 0.06;
      mh += (th - mh) * 0.06;
      render((now - start) * 0.001);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none block h-full w-full", className)}
    />
  );
}
