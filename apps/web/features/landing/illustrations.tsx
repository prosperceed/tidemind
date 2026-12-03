import type { ReactNode } from "react";
import { t } from "@/lib/i18n";

/**
 * Original illustrations for the landing page, drawn as inline SVG in the
 * app's palette. Decorative shapes are aria-hidden; each figure carries a
 * short text alternative through its caption or title.
 */

const ACCENT = "var(--color-accent)";
const ACCENT_STRONG = "var(--color-accent-strong)";
const TEAL = "var(--color-series-4)";
const LINE = "var(--color-line-strong)";
const FAINT = "var(--color-fg-faint)";
const MUTED = "var(--color-fg-muted)";
const FG = "var(--color-fg)";
const INK = "var(--color-ink-900)";
const POSITIVE = "var(--color-positive)";
const WARNING = "var(--color-warning)";
const NEGATIVE = "var(--color-negative)";

/** Section marker: a short tide line before the label, in place of numbers. */
export function TideMark({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-medium tracking-[0.14em] text-accent-strong uppercase">
      <svg aria-hidden width="34" height="10" viewBox="0 0 34 10" fill="none">
        <path d="M1 5c2.6-3.4 5.2-3.4 7.8 0s5.2 3.4 7.8 0 5.2-3.4 7.8 0 5.2 3.4 7.8 0" stroke={ACCENT} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {children}
    </p>
  );
}

const VENUES = [
  { label: "SDEX", x: 70, y: 70, r: 30 },
  { label: "Classic", x: 150, y: 175, r: 24 },
  { label: "Aquarius", x: 60, y: 255, r: 22 },
  { label: "Soroswap", x: 205, y: 60, r: 17 },
  { label: "Comet", x: 225, y: 270, r: 12 },
  { label: "Phoenix", x: 250, y: 160, r: 10 },
];

/** Six venues of different sizes drawn into one view. */
export function ScatteredLiquidity() {
  const hub = { x: 440, y: 165 };
  return (
    <svg viewBox="0 0 520 330" className="h-auto w-full" role="img" aria-label={t("landing.problemTitle")}>
      <defs>
        <radialGradient id="pool" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor={ACCENT_STRONG} stopOpacity="0.55" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0.12" />
        </radialGradient>
        <linearGradient id="stream" x1="0" x2="1">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.05" />
          <stop offset="100%" stopColor={TEAL} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {VENUES.map((venue) => (
        <path
          key={`s-${venue.label}`}
          d={`M${venue.x + venue.r} ${venue.y} C ${(venue.x + hub.x) / 2 + 30} ${venue.y}, ${(venue.x + hub.x) / 2} ${hub.y}, ${hub.x - 46} ${hub.y}`}
          stroke="url(#stream)"
          strokeWidth={Math.max(1.2, venue.r / 9)}
          fill="none"
        />
      ))}
      {VENUES.map((venue) => (
        <g key={venue.label}>
          <circle cx={venue.x} cy={venue.y} r={venue.r} fill="url(#pool)" stroke={ACCENT} strokeOpacity="0.45" />
          <circle cx={venue.x} cy={venue.y} r={venue.r + 6} fill="none" stroke={LINE} strokeDasharray="2 4" />
          <text x={venue.x} y={venue.y + venue.r + 20} textAnchor="middle" fontSize="11" fill={MUTED}>
            {venue.label}
          </text>
        </g>
      ))}
      <rect x={hub.x - 46} y={hub.y - 70} width="92" height="140" rx="6" fill={INK} stroke={TEAL} strokeOpacity="0.6" />
      {[0, 1, 2, 3, 4, 5, 6].map((row) => (
        <rect key={row} x={hub.x - 30} y={hub.y + 50 - row * 16} width="60" height="10" rx="2" fill={row < 6 ? TEAL : ACCENT} opacity={0.25 + row * 0.1} />
      ))}
      <text x={hub.x} y={hub.y + 92} textAnchor="middle" fontSize="12" fontWeight="500" fill={FG}>
        {t("landing.problemOneView")}
      </text>
    </svg>
  );
}

/** Two order books side by side: one deep and tight, one thin with a wide gap. */
export function DepthContrast() {
  const panel = (x: number, title: string, deep: boolean) => {
    const bids = deep ? [10, 22, 34, 48, 62, 78, 96] : [2, 3, 5, 6, 8, 9, 12];
    const asks = deep ? [12, 24, 36, 50, 66, 82, 100] : [3, 4, 6, 7, 9, 11, 13];
    const gap = deep ? 6 : 64;
    const mid = x + 120;
    const base = 170;
    const step = (120 - gap / 2) / bids.length;
    /** Cumulative depth as a staircase, walking away from the mid price in `direction`. */
    const staircase = (levels: number[], direction: -1 | 1) => {
      const start = mid + (direction * gap) / 2;
      let d = `M${start} ${base}`;
      levels.forEach((height, index) => {
        const near = start + direction * index * step;
        d += ` L${near} ${base - height} L${near + direction * step} ${base - height}`;
      });
      return `${d} L${start + direction * levels.length * step} ${base} Z`;
    };
    return (
      <g>
        <rect x={x} y="10" width="240" height="200" rx="6" fill={INK} stroke={LINE} />
        <text x={x + 16} y="34" fontSize="12" fontWeight="500" fill={FG}>
          {title}
        </text>
        <path d={staircase(bids, -1)} fill={POSITIVE} fillOpacity="0.22" stroke={POSITIVE} strokeOpacity="0.8" />
        <path d={staircase(asks, 1)} fill={NEGATIVE} fillOpacity="0.18" stroke={NEGATIVE} strokeOpacity="0.75" />
        <line x1={mid} y1="48" x2={mid} y2={base} stroke={LINE} strokeDasharray="3 4" />
        <line x1={x} y1={base} x2={x + 240} y2={base} stroke={LINE} />
        <text x={x + 16} y={base + 20} fontSize="10" fill={FAINT}>
          {t("landing.thinBids")}
        </text>
        <text x={x + 224} y={base + 20} fontSize="10" fill={FAINT} textAnchor="end">
          {t("landing.thinAsks")}
        </text>
        {!deep ? (
          <g>
            <path d={`M${mid - gap / 2} 120 v-8 M${mid - gap / 2} 116 H${mid + gap / 2} M${mid + gap / 2} 120 v-8`} stroke={WARNING} strokeWidth="1.4" fill="none" />
            <text x={mid} y="104" textAnchor="middle" fontSize="10" fill={WARNING}>
              {t("landing.thinSpread")}
            </text>
          </g>
        ) : null}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 520 220" className="h-auto w-full" role="img" aria-label={t("landing.thinTitle")}>
      {panel(0, t("landing.thinDeep"), true)}
      {panel(280, t("landing.thinThin"), false)}
    </svg>
  );
}

type Part = { label: string; status: "live" | "partial" | "building" };
const STATUS_COLOR = { live: POSITIVE, partial: ACCENT_STRONG, building: WARNING } as const;

/** Hub and six parts, each ringed in its status color. */
export function SystemMap({ parts }: { parts: Part[] }) {
  const center = { x: 280, y: 190 };
  const radius = 140;
  return (
    <svg viewBox="0 0 560 380" className="h-auto w-full" role="img" aria-label={t("landing.systemTitle")}>
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke={LINE} strokeDasharray="2 6" />
      <circle cx={center.x} cy={center.y} r={radius - 60} fill="none" stroke={LINE} strokeOpacity="0.5" />
      {parts.map((part, index) => {
        const angle = (Math.PI * 2 * index) / parts.length - Math.PI / 2;
        const x = center.x + Math.cos(angle) * radius;
        const y = center.y + Math.sin(angle) * radius;
        const color = STATUS_COLOR[part.status];
        const labelBelow = y >= center.y;
        return (
          <g key={part.label}>
            <line x1={center.x} y1={center.y} x2={x} y2={y} stroke={color} strokeOpacity="0.35" />
            <circle cx={x} cy={y} r="17" fill={INK} stroke={color} strokeWidth="1.6" strokeDasharray={part.status === "building" ? "4 3" : undefined} />
            <circle cx={x} cy={y} r="5" fill={color} fillOpacity={part.status === "building" ? 0.5 : 1} />
            <text x={x} y={labelBelow ? y + 36 : y - 28} textAnchor="middle" fontSize="12" fill={FG}>
              {part.label}
            </text>
          </g>
        );
      })}
      <circle cx={center.x} cy={center.y} r="44" fill={INK} stroke={ACCENT} strokeWidth="1.6" />
      <path
        d={`M${center.x - 22} ${center.y - 4}c4-6 8-6 12 0s8 6 12 0 8-6 12 0 M${center.x - 22} ${center.y + 8}c4-6 8-6 12 0s8 6 12 0 8-6 12 0`}
        stroke={ACCENT_STRONG}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <text x={center.x} y={center.y + 64} textAnchor="middle" fontSize="12" fontWeight="500" fill={ACCENT_STRONG}>
        {t("landing.systemHub")}
      </text>
    </svg>
  );
}

/** Small pictograms for the four swap steps. */
export function SwapPictogram({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <svg aria-hidden viewBox="0 0 120 80" className="h-28 w-full">
      <rect x="1" y="1" width="118" height="78" rx="6" fill={INK} stroke={LINE} />
      {step === 1 ? (
        <g fill="none" strokeLinecap="round">
          <circle cx="22" cy="40" r="6" fill={ACCENT} />
          <path d="M28 40 C55 40 55 20 92 20" stroke={ACCENT} strokeWidth="2" />
          <path d="M28 40 H92" stroke={ACCENT_STRONG} strokeWidth="2.6" />
          <path d="M28 40 C55 40 55 60 92 60" stroke={ACCENT} strokeOpacity="0.5" strokeWidth="1.6" />
          <circle cx="98" cy="40" r="6" fill={TEAL} />
        </g>
      ) : null}
      {step === 2 ? (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {[22, 40, 58].map((y, index) => (
            <g key={y}>
              <path d={`M28 ${y} l4 4 l7 -8`} stroke={index === 2 ? WARNING : POSITIVE} strokeWidth="2" />
              <path d={`M48 ${y} H${index === 1 ? 82 : 94}`} stroke={MUTED} strokeOpacity="0.5" strokeWidth="2" />
            </g>
          ))}
        </g>
      ) : null}
      {step === 3 ? (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="30" y="22" width="52" height="38" rx="5" stroke={ACCENT_STRONG} strokeWidth="2" />
          <path d="M30 32 H82" stroke={ACCENT_STRONG} strokeWidth="2" />
          <rect x="62" y="38" width="20" height="12" rx="3" stroke={ACCENT_STRONG} strokeWidth="2" />
          <path d="M80 66 l14 -26 l6 3 l-14 26 l-7 3 z" stroke={TEAL} strokeWidth="1.8" />
        </g>
      ) : null}
      {step === 4 ? (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[0, 1, 2].map((index) => (
            <rect key={index} x={20 + index * 28} y="28" width="22" height="24" rx="3" stroke={index === 2 ? POSITIVE : LINE} fill={index === 2 ? "var(--color-positive-soft)" : "none"} strokeWidth="1.8" />
          ))}
          <path d="M42 40 h6 M70 40 h6" stroke={FAINT} strokeWidth="1.6" />
          <path d="M82 40 l3.5 3.5 l6 -7" stroke={POSITIVE} strokeWidth="2" />
        </g>
      ) : null}
    </svg>
  );
}

/** Code produces results; the model only explains them and never reaches keys, funds or limits. */
export function ExplainVsDecide() {
  const box = (x: number, title: string, body: string, color: string) => (
    <g>
      <rect x={x} y="30" width="176" height="130" rx="6" fill={INK} stroke={color} strokeOpacity="0.6" />
      <text x={x + 16} y="58" fontSize="15" fontWeight="500" fill={FG}>
        {title}
      </text>
      <text x={x + 16} y="144" fontSize="12" fill={MUTED}>
        {body}
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 600 190" className="h-auto w-full" role="img" aria-label={t("landing.aiTitle")}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill={ACCENT_STRONG} />
        </marker>
      </defs>
      {box(0, t("landing.aiCode"), t("landing.aiCodeBody"), ACCENT)}
      <g fill="none" stroke={ACCENT_STRONG} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M26 84 l-10 10 l10 10 M58 84 l10 10 l-10 10 M48 80 l-10 28" />
      </g>
      {[0, 1, 2].map((row) => (
        <rect key={row} x={88} y={80 + row * 12} width={64 - row * 14} height="6" rx="2" fill={ACCENT} opacity={0.85 - row * 0.2} />
      ))}
      <path d="M182 95 H214" stroke={ACCENT_STRONG} strokeWidth="1.8" markerEnd="url(#arrow)" />
      {box(222, t("landing.aiModel"), t("landing.aiModelBody"), TEAL)}
      <path
        d="M242 76 h84 a7 7 0 0 1 7 7 v22 a7 7 0 0 1 -7 7 h-60 l-12 10 v-10 h-12 a7 7 0 0 1 -7 -7 v-22 a7 7 0 0 1 7 -7 z"
        fill="none"
        stroke={TEAL}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M256 90 h52 M256 99 h34" stroke={MUTED} strokeOpacity="0.6" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M404 95 H436" stroke={FAINT} strokeWidth="1.8" strokeDasharray="3 4" />
      <line x1="446" y1="24" x2="446" y2="166" stroke={NEGATIVE} strokeWidth="2.2" />
      <g transform="translate(433 82)">
        <circle cx="13" cy="13" r="12" fill={INK} stroke={NEGATIVE} strokeWidth="2" />
        <path d="M4.8 4.8 L21.2 21.2" stroke={NEGATIVE} strokeWidth="2" />
      </g>
      <text x="466" y="86" fontSize="12" fill={NEGATIVE}>
        {t("landing.aiNever")}
      </text>
      <text x="466" y="106" fontSize="14" fontWeight="500" fill={FG}>
        {t("landing.aiNeverBody")}
      </text>
    </svg>
  );
}

/** A tide line with three stations: done, in progress, next. */
export function TideTimeline() {
  const stations = [
    { x: 150, fill: POSITIVE, ring: POSITIVE, dashed: false, filled: true },
    { x: 450, fill: WARNING, ring: WARNING, dashed: true, filled: true },
    { x: 750, fill: "none", ring: FAINT, dashed: false, filled: false },
  ];
  return (
    <svg aria-hidden viewBox="0 0 900 70" className="h-auto w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="tide" x1="0" x2="1">
          <stop offset="0%" stopColor={POSITIVE} />
          <stop offset="50%" stopColor={WARNING} />
          <stop offset="100%" stopColor={FAINT} stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path
        d="M0 35 C 50 15, 100 15, 150 35 S 250 55, 300 35 S 400 15, 450 35 S 550 55, 600 35 S 700 15, 750 35 S 850 55, 900 35"
        stroke="url(#tide)"
        strokeWidth="2.4"
        fill="none"
      />
      {stations.map((station) => (
        <g key={station.x}>
          <circle cx={station.x} cy="35" r="13" fill={INK} stroke={station.ring} strokeWidth="2" strokeDasharray={station.dashed ? "4 3" : undefined} />
          {station.filled ? <circle cx={station.x} cy="35" r="5.5" fill={station.fill} /> : null}
        </g>
      ))}
    </svg>
  );
}
