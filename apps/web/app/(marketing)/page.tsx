import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Code2,
  Eye,
  Gauge,
  KeyRound,
  Percent,
  Radio,
  Scale,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { REPO_URL } from "@/components/layout/app-shell";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
import { buttonClasses } from "@/components/ui/button";
import { DepthContrast, ExplainVsDecide, ScatteredLiquidity, SwapPictogram, SystemMap, TideMark, TideTimeline } from "@/features/landing/illustrations";
import { OrderFlow, type FlowBin } from "@/features/landing/order-flow";
import { revealDelay } from "@/features/landing/reveal";
import { ScrollMotion } from "@/features/landing/scroll-motion";
import { cn } from "@/lib/cn";
import { t, type MessageKey } from "@/lib/i18n";

const FLOW_BINS: FlowBin[] = [
  { id: "sdex", label: "SDEX", weight: 30 },
  { id: "classic-pools", label: "Classic", weight: 22 },
  { id: "soroswap", label: "Soroswap", weight: 14 },
  { id: "aquarius", label: "Aquarius", weight: 20 },
  { id: "phoenix", label: "Phoenix", weight: 6 },
  { id: "comet", label: "Comet", weight: 8 },
];

const HERO_FACTS: { icon: LucideIcon; label: MessageKey }[] = [
  { icon: Radio, label: "landing.heroFact1" },
  { icon: KeyRound, label: "landing.heroFact2" },
  { icon: Scale, label: "landing.heroFact3" },
];

const STATS: { value: MessageKey; label: MessageKey }[] = [
  { value: "landing.stat1Value", label: "landing.stat1Label" },
  { value: "landing.stat2Value", label: "landing.stat2Label" },
  { value: "landing.stat3Value", label: "landing.stat3Label" },
  { value: "landing.stat4Value", label: "landing.stat4Label" },
];

const AUDIENCES: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: Wallet, title: "landing.forTraders", body: "landing.forTradersBody" },
  { icon: SlidersHorizontal, title: "landing.forMakers", body: "landing.forMakersBody" },
  { icon: Code2, title: "landing.forBuilders", body: "landing.forBuildersBody" },
];

const PARTS = [
  { label: "landing.partRouter", status: "partial" },
  { label: "landing.partIntel", status: "live" },
  { label: "landing.partQuoting", status: "building" },
  { label: "landing.partSimulator", status: "building" },
  { label: "landing.partContracts", status: "building" },
  { label: "landing.partApi", status: "live" },
] as const satisfies readonly { label: MessageKey; status: "live" | "partial" | "building" }[];

const LEGEND: { status: "live" | "partial" | "building"; label: MessageKey; className: string }[] = [
  { status: "live", label: "landing.statusLive", className: "bg-positive" },
  { status: "partial", label: "landing.statusPartial", className: "bg-accent-strong" },
  { status: "building", label: "landing.statusBuilding", className: "border border-dashed border-warning bg-warning/40" },
];

const SWAP_STEPS = [
  { step: 1, title: "landing.swapStep1", body: "landing.swapStep1Body" },
  { step: 2, title: "landing.swapStep2", body: "landing.swapStep2Body" },
  { step: 3, title: "landing.swapStep3", body: "landing.swapStep3Body" },
  { step: 4, title: "landing.swapStep4", body: "landing.swapStep4Body" },
] as const satisfies readonly { step: 1 | 2 | 3 | 4; title: MessageKey; body: MessageKey }[];

const PRINCIPLES: { icon: LucideIcon; label: MessageKey }[] = [
  { icon: KeyRound, label: "landing.principle1" },
  { icon: Eye, label: "landing.principle2" },
  { icon: Gauge, label: "landing.principle3" },
  { icon: Percent, label: "landing.principle4" },
];

const ROADMAP: { title: MessageKey; items: MessageKey[] }[] = [
  { title: "landing.roadmapNow", items: ["landing.roadmapNow1", "landing.roadmapNow2", "landing.roadmapNow3"] },
  { title: "landing.roadmapNext", items: ["landing.roadmapNext1", "landing.roadmapNext2", "landing.roadmapNext3"] },
  { title: "landing.roadmapLater", items: ["landing.roadmapLater1", "landing.roadmapLater2", "landing.roadmapLater3"] },
];

/** A section with one visual and a short caption, side by side; `flip` puts the visual first. */
function Feature({
  id,
  mark,
  title,
  body,
  visual,
  flip = false,
  children,
}: {
  id: string;
  mark: MessageKey;
  title: MessageKey;
  body: MessageKey;
  visual: ReactNode;
  flip?: boolean;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div data-reveal={flip ? "right" : "left"} className={cn(flip && "lg:order-2")}>
          <TideMark>{t(mark)}</TideMark>
          <h2 className="mt-5 font-display text-3xl font-medium tracking-tight text-balance text-fg sm:text-4xl">{t(title)}</h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-pretty text-fg-muted">{t(body)}</p>
          {children}
        </div>
        <div data-reveal="zoom" style={revealDelay(1, 120)} className={cn("rounded-md border border-line bg-ink-950/60 p-5 sm:p-8", flip && "lg:order-1")}>
          {visual}
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <ScrollMotion />
      <header className="sticky top-0 z-40 border-b border-line transition-[background-color,backdrop-filter] duration-300 [html[data-scrolled]_&]:bg-ink-950/80 [html[data-scrolled]_&]:backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/" aria-label="Tidemind home" className="rounded-md">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-6 text-sm text-fg-muted md:flex">
            <a href="#problem" className="rounded-xs hover:text-fg">{t("landing.navProblem")}</a>
            <a href="#system" className="rounded-xs hover:text-fg">{t("landing.navSystem")}</a>
            <a href="#swaps" className="rounded-xs hover:text-fg">{t("landing.navSwaps")}</a>
            <a href="#ai" className="rounded-xs hover:text-fg">{t("landing.navAi")}</a>
            <a href="#roadmap" className="rounded-xs hover:text-fg">{t("landing.navRoadmap")}</a>
          </nav>
          <Link href="/dashboard" className={buttonClasses("primary", "sm", "ml-auto")}>
            {t("common.openApp")}
          </Link>
        </div>
        <div aria-hidden className="scroll-progress absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-accent via-accent-strong to-positive" />
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        <section className="relative overflow-hidden border-b border-line">
          <div aria-hidden className="absolute inset-0 parallax-30">
            <GradientMesh variant="soft" className="opacity-70" />
          </div>
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:py-24">
            <div className="parallax-up-6">
              <h1 data-reveal className="font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
                {t("landing.heroTitle")}
              </h1>
              <p data-reveal style={revealDelay(1, 110)} className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-fg-muted sm:text-lg">
                {t("landing.heroBody")}
              </p>
              <div data-reveal style={revealDelay(2, 110)} className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/routes" className={buttonClasses("primary", "md", "h-10 px-5")}>
                  {t("landing.heroPrimary")}
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
                <a href={`${REPO_URL}#readme`} className={buttonClasses("secondary", "md", "h-10 px-5")}>
                  <BookOpen aria-hidden className="size-4" />
                  {t("landing.heroSecondary")}
                </a>
              </div>
              <ul data-reveal style={revealDelay(3, 110)} className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-6 text-xs text-fg-muted">
                {HERO_FACTS.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-2">
                    <Icon aria-hidden className="size-3.5 text-accent-strong" strokeWidth={1.75} />
                    {t(label)}
                  </li>
                ))}
              </ul>
            </div>
            <figure data-reveal="zoom" style={revealDelay(2, 140)} className="rounded-md border border-line-strong bg-ink-950/70 p-5 backdrop-blur sm:p-6">
              <p className="mb-4 border-b border-line pb-3 text-xs font-medium text-fg">{t("landing.flowTitle")}</p>
              <OrderFlow bins={FLOW_BINS} />
              <figcaption className="mt-3 border-t border-line pt-3 text-2xs text-fg-faint">{t("landing.flowCaption")}</figcaption>
            </figure>
          </div>

          <dl className="relative mx-auto grid max-w-6xl grid-cols-2 border-t border-line lg:grid-cols-4">
            {STATS.map(({ value, label }, index) => (
              <div
                key={value}
                data-reveal
                style={revealDelay(index)}
                className={cn(
                  "px-4 py-6 sm:px-6",
                  index % 2 === 1 && "border-l border-line",
                  index >= 2 && "border-t border-line lg:border-t-0",
                  index === 2 && "lg:border-l",
                )}
              >
                <dt className="sr-only">{t(label)}</dt>
                <dd>
                  <span className="num block font-display text-3xl text-fg">{t(value)}</span>
                  <span aria-hidden className="mt-1 block text-xs leading-snug text-fg-faint">
                    {t(label)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <Feature id="problem" mark="landing.problemMark" title="landing.problemTitle" body="landing.problemBody" visual={<ScatteredLiquidity />} />

        <Feature id="thin" mark="landing.thinMark" title="landing.thinTitle" body="landing.thinBody" visual={<DepthContrast />} flip />

        <section aria-label={t("landing.forMark")} className="border-y border-line bg-ink-950/40">
          <ul className="mx-auto grid max-w-6xl grid-cols-1 md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, title, body }, index) => (
              <li
                key={title}
                data-reveal
                style={revealDelay(index, 120)}
                className={cn("flex gap-4 px-4 py-8 sm:px-6", index > 0 && "border-t border-line md:border-t-0 md:border-l")}
              >
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-strong" strokeWidth={1.75} />
                <div>
                  <h3 className="text-sm font-medium text-fg">{t(title)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <Feature
          id="system"
          mark="landing.systemMark"
          title="landing.systemTitle"
          body="landing.systemBody"
          visual={<SystemMap parts={PARTS.map((part) => ({ label: t(part.label), status: part.status }))} />}
        >
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg-muted">
            {LEGEND.map(({ status, label, className }) => (
              <li key={status} className="flex items-center gap-2">
                <span aria-hidden className={cn("inline-block size-2.5 rounded-full", className)} />
                {t(label)}
              </li>
            ))}
          </ul>
        </Feature>

        <section id="swaps" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-24">
          <div data-reveal className="max-w-2xl">
            <TideMark>{t("landing.swapMark")}</TideMark>
            <h2 className="mt-5 font-display text-3xl font-medium tracking-tight text-balance text-fg sm:text-4xl">{t("landing.swapTitle")}</h2>
            <p className="mt-4 text-base leading-relaxed text-pretty text-fg-muted">{t("landing.swapBody")}</p>
          </div>
          <ol className="relative mt-12 grid grid-cols-2 gap-6 lg:grid-cols-4">
            <span
              aria-hidden
              data-reveal="line"
              className="absolute top-14 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-accent/0 via-accent/60 to-positive/60 lg:block"
            />
            {SWAP_STEPS.map(({ step, title, body }, index) => (
              <li key={step} data-reveal style={revealDelay(index, 140)} className="relative">
                <SwapPictogram step={step} />
                <h3 className="mt-4 text-sm font-medium text-fg">{t(title)}</h3>
                <p className="mt-1 text-sm text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-12 flex flex-wrap gap-2">
            {PRINCIPLES.map(({ icon: Icon, label }, index) => (
              <li key={label} data-reveal style={revealDelay(index, 70)} className="flex items-center gap-2 rounded-full border border-line-strong bg-ink-900 px-3.5 py-1.5 text-xs text-fg-muted">
                <Icon aria-hidden className="size-3.5 text-accent-strong" strokeWidth={1.75} />
                {t(label)}
              </li>
            ))}
          </ul>
        </section>

        <Feature id="ai" mark="landing.aiMark" title="landing.aiTitle" body="landing.aiBody" visual={<ExplainVsDecide />} flip />

        <section id="roadmap" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-24">
          <div data-reveal>
            <TideMark>{t("landing.roadmapMark")}</TideMark>
          </div>
          <h2 data-reveal style={revealDelay(1)} className="mt-5 font-display text-3xl font-medium tracking-tight text-balance text-fg sm:text-4xl">{t("landing.roadmapTitle")}</h2>
          <div data-reveal="zoom" className="mt-12 hidden lg:block">
            <TideTimeline />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-3">
            {ROADMAP.map(({ title, items }, index) => (
              <div key={title} data-reveal style={revealDelay(index, 140)} className="sm:text-center">
                <h3 className="text-sm font-medium text-fg">{t(title)}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-fg-muted">
                  {items.map((key) => (
                    <li key={key}>{t(key)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
          <div data-reveal="zoom" className="relative overflow-hidden rounded-md border border-line-strong bg-ink-900">
            <GradientMesh variant="soft" className="opacity-60" />
            <div className="relative grid items-center gap-8 px-6 py-12 sm:px-12 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <TideMark>{t("landing.statusEyebrow")}</TideMark>
                <h2 className="mt-4 max-w-2xl font-display text-3xl font-medium tracking-tight text-balance text-white">{t("landing.statusTitle")}</h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-muted">{t("landing.statusBody")}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} className={buttonClasses("primary", "md", "h-10 px-5")}>
                  {t("landing.statusCta")}
                </a>
                <Link href="/dashboard" className={buttonClasses("secondary", "md", "h-10 px-5")}>
                  {t("common.openApp")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-fg-faint sm:flex-row sm:items-center sm:px-6">
          <Logo className="opacity-80" />
          <p className="sm:ml-4">{t("landing.footerNote")}</p>
          <p className="sm:ml-auto">Apache-2.0</p>
        </div>
      </footer>
    </div>
  );
}
