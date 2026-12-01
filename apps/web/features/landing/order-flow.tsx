"use client";

import { useEffect, useRef } from "react";

export type FlowBin = { id: string; label: string; weight: number };

type Particle = {
  x: number;
  y: number;
  vy: number;
  bin: number;
  row: number;
  hue: "accent" | "white";
};

type Landed = { bin: number; slot: number; hue: Particle["hue"] };

const ROWS = 9;
const MAX_LANDED = 240;
const SPAWN_MS = 70;

function pickBin(bins: FlowBin[], random: number): number {
  const total = bins.reduce((sum, bin) => sum + bin.weight, 0);
  let cursor = random * total;
  for (const [index, bin] of bins.entries()) {
    cursor -= bin.weight;
    if (cursor <= 0) return index;
  }
  return bins.length - 1;
}

/**
 * Decorative illustration of the router: an order falls through a field of
 * pegs and settles across venue bins in proportion to their depth. Purely
 * visual and hidden from assistive tech; the caption carries the meaning.
 * Renders a still frame when the user prefers reduced motion.
 */
export function OrderFlow({ bins }: { bins: FlowBin[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let landed: Landed[] = [];
    let counts = bins.map(() => 0);
    let lastSpawn = 0;
    let frame = 0;
    let fade = 1;

    const geometry = () => {
      const left = width * 0.06;
      const right = width * 0.94;
      const binWidth = (right - left) / bins.length;
      const pegTop = height * 0.2;
      const pegBottom = height * 0.66;
      const pegGap = (pegBottom - pegTop) / (ROWS - 1);
      const pegSpacing = (right - left) / 12;
      const binTop = height * 0.72;
      const binBottom = height * 0.97;
      return { left, right, binWidth, pegTop, pegBottom, pegGap, pegSpacing, binTop, binBottom };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const binCenter = (bin: number) => {
      const g = geometry();
      return g.left + g.binWidth * (bin + 0.5);
    };

    const slotPosition = (bin: number, slot: number) => {
      const g = geometry();
      const dot = Math.max(5, Math.min(8, g.binWidth / 9));
      const perRow = Math.max(3, Math.floor((g.binWidth - 10) / dot));
      const col = slot % perRow;
      const row = Math.floor(slot / perRow);
      const startX = g.left + g.binWidth * bin + (g.binWidth - perRow * dot) / 2 + dot / 2;
      return { x: startX + col * dot, y: g.binBottom - dot / 2 - row * dot, r: dot * 0.36 };
    };

    const spawn = () => {
      const g = geometry();
      const bin = pickBin(bins, Math.random());
      particles.push({
        x: width / 2 + (Math.random() - 0.5) * g.pegSpacing * 0.4,
        y: height * 0.04,
        vy: height * 0.0045 + Math.random() * height * 0.0015,
        bin,
        row: 0,
        hue: Math.random() < 0.25 ? "accent" : "white",
      });
    };

    const drawFrame = () => {
      const g = geometry();
      context.clearRect(0, 0, width, height);

      context.strokeStyle = "rgba(255,255,255,0.18)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(width / 2 - g.pegSpacing * 1.6, 0);
      context.lineTo(width / 2 - g.pegSpacing * 0.35, height * 0.13);
      context.lineTo(width / 2 - g.pegSpacing * 0.35, height * 0.16);
      context.moveTo(width / 2 + g.pegSpacing * 1.6, 0);
      context.lineTo(width / 2 + g.pegSpacing * 0.35, height * 0.13);
      context.lineTo(width / 2 + g.pegSpacing * 0.35, height * 0.16);
      context.stroke();

      for (let row = 0; row < ROWS; row += 1) {
        const y = g.pegTop + row * g.pegGap;
        const offset = row % 2 === 0 ? 0 : g.pegSpacing / 2;
        for (let x = g.left + offset; x <= g.right + 0.5; x += g.pegSpacing) {
          const distance = Math.abs(x - width / 2) / (width / 2);
          context.fillStyle = `rgba(150,170,205,${0.3 - distance * 0.18})`;
          context.beginPath();
          context.arc(x, y, 1.6, 0, Math.PI * 2);
          context.fill();
        }
      }

      context.strokeStyle = "rgba(255,255,255,0.10)";
      context.beginPath();
      for (let i = 0; i <= bins.length; i += 1) {
        const x = g.left + g.binWidth * i;
        context.moveTo(x, g.binTop);
        context.lineTo(x, g.binBottom);
      }
      context.moveTo(g.left, g.binBottom);
      context.lineTo(g.right, g.binBottom);
      context.stroke();

      context.globalAlpha = fade;
      for (const dot of landed) {
        const position = slotPosition(dot.bin, dot.slot);
        context.fillStyle = dot.hue === "accent" ? "#5b8de8" : "rgba(226,230,238,0.9)";
        context.beginPath();
        context.arc(position.x, position.y, position.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;

      for (const particle of particles) {
        context.fillStyle = particle.hue === "accent" ? "#7ea6f2" : "#f1f3f7";
        context.beginPath();
        context.arc(particle.x, particle.y, 2.4, 0, Math.PI * 2);
        context.fill();
      }
    };

    const step = (time: number) => {
      const g = geometry();
      if (time - lastSpawn > SPAWN_MS && landed.length + particles.length < MAX_LANDED) {
        spawn();
        lastSpawn = time;
      }

      particles = particles.filter((particle) => {
        particle.y += particle.vy;
        const target = binCenter(particle.bin);
        const nextRowY = g.pegTop + particle.row * g.pegGap;
        if (particle.row < ROWS && particle.y >= nextRowY) {
          const bias = target > particle.x ? 0.82 : 0.18;
          particle.x += (Math.random() < bias ? 1 : -1) * (g.pegSpacing / 2);
          particle.x = Math.min(g.right, Math.max(g.left, particle.x));
          particle.row += 1;
        }
        if (particle.row >= ROWS) particle.x += (target - particle.x) * 0.12;
        const slot = counts[particle.bin] ?? 0;
        const rest = slotPosition(particle.bin, slot);
        if (particle.y >= rest.y) {
          landed.push({ bin: particle.bin, slot, hue: particle.hue });
          counts[particle.bin] = slot + 1;
          return false;
        }
        return true;
      });

      if (landed.length >= MAX_LANDED - 2 && particles.length === 0) {
        fade -= 0.02;
        if (fade <= 0) {
          landed = [];
          counts = bins.map(() => 0);
          fade = 1;
        }
      }

      drawFrame();
      frame = window.requestAnimationFrame(step);
    };

    const stillFrame = () => {
      landed = [];
      counts = bins.map(() => 0);
      for (let i = 0; i < 170; i += 1) {
        const bin = pickBin(bins, (i * 0.6180339887) % 1);
        const slot = counts[bin] ?? 0;
        landed.push({ bin, slot, hue: i % 4 === 0 ? "accent" : "white" });
        counts[bin] = slot + 1;
      }
      drawFrame();
    };

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduceMotion) stillFrame();
    });
    observer.observe(canvas);

    if (reduceMotion) stillFrame();
    else frame = window.requestAnimationFrame(step);

    const onVisibility = () => {
      if (reduceMotion) return;
      if (document.hidden) window.cancelAnimationFrame(frame);
      else frame = window.requestAnimationFrame(step);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [bins]);

  return (
    <div aria-hidden className="w-full">
      <canvas ref={canvasRef} className="block aspect-[5/4] w-full" />
      <div className="grid px-[6%]" style={{ gridTemplateColumns: `repeat(${bins.length}, minmax(0, 1fr))` }}>
        {bins.map((bin) => (
          <span key={bin.id} className="truncate pt-2 text-center text-[10px] tracking-wide text-fg-faint">
            {bin.label}
          </span>
        ))}
      </div>
    </div>
  );
}
