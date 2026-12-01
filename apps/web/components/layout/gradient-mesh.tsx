import { cn } from "@/lib/cn";

type GradientMeshProps = {
  /** "hero" is the full blend; "soft" is a quieter version for secondary panels. */
  variant?: "hero" | "soft";
  className?: string;
};

/**
 * Decorative background: blurred blue, teal and navy fields blended together
 * and drifting slowly, with fine grain to stop banding and a fade at the
 * bottom so foreground text keeps its contrast. Motion stops automatically
 * under prefers-reduced-motion (see globals.css).
 */
export function GradientMesh({ variant = "hero", className }: GradientMeshProps) {
  const soft = variant === "soft";
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        className="mesh-field animate-drift-a -top-[30%] -left-[10%] h-[85%] w-[60%]"
        style={{ background: "radial-gradient(closest-side, rgb(47 111 228 / 0.75), transparent)", opacity: soft ? 0.5 : 1 }}
      />
      <div
        className="mesh-field animate-drift-b -top-[20%] right-[-15%] h-[75%] w-[55%]"
        style={{ background: "radial-gradient(closest-side, rgb(42 157 143 / 0.6), transparent)", opacity: soft ? 0.4 : 0.9 }}
      />
      <div
        className="mesh-field animate-drift-c top-[15%] left-[25%] h-[70%] w-[50%]"
        style={{ background: "radial-gradient(closest-side, rgb(56 132 255 / 0.45), transparent)", opacity: soft ? 0.3 : 0.75 }}
      />
      <div
        className="mesh-field animate-drift-b bottom-[-35%] left-[-5%] h-[70%] w-[45%]"
        style={{ background: "radial-gradient(closest-side, rgb(31 79 174 / 0.7), transparent)", opacity: soft ? 0.4 : 0.75 }}
      />
      <div
        className="mesh-field animate-drift-c top-[-12%] left-[10%] h-[38%] w-[80%] -rotate-12"
        style={{
          background: "linear-gradient(90deg, transparent, rgb(56 132 255 / 0.35) 30%, rgb(45 190 170 / 0.3) 65%, transparent)",
          filter: "blur(48px)",
          opacity: soft ? 0.4 : 0.85,
        }}
      />
      <div className="grain absolute inset-0 opacity-[0.18]" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-ink-900/10 to-ink-900/85" />
    </div>
  );
}
