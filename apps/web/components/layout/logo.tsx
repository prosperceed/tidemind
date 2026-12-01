import { cn } from "@/lib/cn";

/** Tidemind mark: three tide lines rising inside a rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6", className)}>
      <rect x="0.5" y="0.5" width="23" height="23" rx="6" fill="url(#tm-mark)" stroke="rgb(255 255 255 / 0.14)" />
      <path d="M5 15.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 7.4-.4" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M5 11.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 7.4-.4" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M5 7.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 7.4-.4" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.6" strokeLinecap="round" />
      <defs>
        <linearGradient id="tm-mark" x1="0" y1="0" x2="24" y2="24">
          <stop offset="0" stopColor="#3d7cf0" />
          <stop offset="1" stopColor="#1f4fae" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-[15px] font-semibold tracking-tight text-fg">Tidemind</span>
    </span>
  );
}
