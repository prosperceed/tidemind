import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  BookOpen,
  Boxes,
  Check,
  CircleCheck,
  Code2,
  FileSignature,
  Hammer,
  History,
  Layers,
  ListChecks,
  Network,
  Route,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { REPO_URL } from "@/components/layout/app-shell";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
import { Badge, Dot, type Tone } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { OrderFlow, type FlowBin } from "@/features/landing/order-flow";
import { t, type MessageKey } from "@/lib/i18n";

const FLOW_BINS: FlowBin[] = [
  { id: "sdex", label: "SDEX", weight: 30 },
  { id: "classic-pools", label: "Classic", weight: 22 },
  { id: "soroswap", label: "Soroswap", weight: 14 },
  { id: "aquarius", label: "Aquarius", weight: 20 },
  { id: "phoenix", label: "Phoenix", weight: 6 },
  { id: "comet", label: "Comet", weight: 8 },
];

const HERO_FACTS: MessageKey[] = ["landing.heroFact1", "landing.heroFact2", "landing.heroFact3"];

const AUDIENCES: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: Wallet, title: "landing.audienceTraders", body: "landing.audienceTradersBody" },
  { icon: SlidersHorizontal, title: "landing.audienceMakers", body: "landing.audienceMakersBody" },
  { icon: Code2, title: "landing.audienceBuilders", body: "landing.audienceBuildersBody" },
];

const PROBLEMS: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: Layers, title: "landing.problem1Title", body: "landing.problem1Body" },
  { icon: TriangleAlert, title: "landing.problem2Title", body: "landing.problem2Body" },
  { icon: Users, title: "landing.problem3Title", body: "landing.problem3Body" },
];

type Status = "live" | "partial" | "building";
const STATUS: Record<Status, { label: MessageKey; tone: Tone }> = {
  live: { label: "landing.statusLive", tone: "positive" },
  partial: { label: "landing.statusPartial", tone: "accent" },
  building: { label: "landing.statusBuilding", tone: "warning" },
};

const MODULES: { icon: LucideIcon; title: MessageKey; body: MessageKey; status: Status; href?: "/routes" | "/dashboard" | "/quoting" | "/simulator" }[] = [
  { icon: Route, title: "landing.moduleRouterTitle", body: "landing.moduleRouterBody", status: "partial", href: "/routes" },
  { icon: Activity, title: "landing.moduleIntelTitle", body: "landing.moduleIntelBody", status: "live", href: "/dashboard" },
  { icon: SlidersHorizontal, title: "landing.moduleQuotingTitle", body: "landing.moduleQuotingBody", status: "building", href: "/quoting" },
  { icon: History, title: "landing.moduleSimulatorTitle", body: "landing.moduleSimulatorBody", status: "building", href: "/simulator" },
  { icon: ShieldCheck, title: "landing.moduleContractsTitle", body: "landing.moduleContractsBody", status: "building" },
  { icon: Network, title: "landing.moduleApiTitle", body: "landing.moduleApiBody", status: "live" },
];

const SWAP_STEPS: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: ScanSearch, title: "landing.swapStep1Title", body: "landing.swapStep1Body" },
  { icon: ListChecks, title: "landing.swapStep2Title", body: "landing.swapStep2Body" },
  { icon: FileSignature, title: "landing.swapStep3Title", body: "landing.swapStep3Body" },
  { icon: CircleCheck, title: "landing.swapStep4Title", body: "landing.swapStep4Body" },
];

const PRINCIPLES: MessageKey[] = ["landing.principle1", "landing.principle2", "landing.principle3", "landing.principle4"];

const AI_DOES: MessageKey[] = ["landing.aiDoes1", "landing.aiDoes2", "landing.aiDoes3"];
const AI_NEVER: MessageKey[] = ["landing.aiDoesnt1", "landing.aiDoesnt2", "landing.aiDoesnt3"];

const ROADMAP: { icon: LucideIcon; title: MessageKey; tone: Tone; items: MessageKey[] }[] = [
  {
    icon: CircleCheck,
    title: "landing.roadmapNow",
    tone: "positive",
    items: ["landing.roadmapNow1", "landing.roadmapNow2", "landing.roadmapNow3", "landing.roadmapNow4", "landing.roadmapNow5"],
  },
  {
    icon: Hammer,
    title: "landing.roadmapNext",
    tone: "warning",
    items: ["landing.roadmapNext1", "landing.roadmapNext2", "landing.roadmapNext3", "landing.roadmapNext4", "landing.roadmapNext5"],
  },
  {
    icon: Boxes,
    title: "landing.roadmapLater",
    tone: "neutral",
    items: ["landing.roadmapLater1", "landing.roadmapLater2", "landing.roadmapLater3", "landing.roadmapLater4", "landing.roadmapLater5"],
  },
];

function SectionHeading({ eyebrow, title, body }: { eyebrow: MessageKey; title: MessageKey; body?: MessageKey }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-medium tracking-wider text-accent-strong uppercase">{t(eyebrow)}</p>
      <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-balance text-fg sm:text-4xl">{t(title)}</h2>
      {body ? <p className="mt-4 text-base leading-relaxed text-pretty text-fg-muted">{t(body)}</p> : null}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "linear-gradient(180deg, rgb(47 111 228 / 0.07) 0%, transparent 40%)" }}
      />

      <header className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Tidemind home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-5 text-sm text-fg-muted md:flex">
          <a href="#vision" className="rounded-xs hover:text-fg">{t("landing.navVision")}</a>
          <a href="#modules" className="rounded-xs hover:text-fg">{t("landing.navModules")}</a>
          <a href="#swaps" className="rounded-xs hover:text-fg">{t("landing.navSwaps")}</a>
          <a href="#ai" className="rounded-xs hover:text-fg">{t("landing.navAi")}</a>
          <a href="#roadmap" className="rounded-xs hover:text-fg">{t("landing.navRoadmap")}</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/dashboard" className={buttonClasses("primary", "sm")}>
            {t("common.openApp")}
          </Link>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        <section className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6">
          <div className="hero-surface relative overflow-hidden rounded-xl border border-line-strong">
            <GradientMesh className="h-[640px]" />
            <div className="relative px-6 pt-16 pb-12 text-center sm:px-12 sm:pt-20">
              <h1 className="mx-auto max-w-3xl font-display text-4xl font-medium tracking-tight text-balance text-white sm:text-6xl">
                {t("landing.heroTitle")}
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-pretty text-fg-muted sm:text-lg">{t("landing.heroBody")}</p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/routes" className={buttonClasses("primary", "md", "h-10 px-5")}>
                  {t("landing.heroPrimary")}
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
                <a href={`${REPO_URL}#readme`} className={buttonClasses("secondary", "md", "h-10 px-5")}>
                  <BookOpen aria-hidden className="size-4" />
                  {t("landing.heroSecondary")}
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-fg-muted">
                {HERO_FACTS.map((key) => (
                  <li key={key} className="flex items-center gap-2">
                    <Dot tone="positive" />
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative grid items-center gap-10 border-t border-white/[0.06] bg-ink-950/40 px-6 py-12 sm:px-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
              <div>
                <h2 className="font-display text-2xl font-medium tracking-tight text-fg">{t("landing.flowTitle")}</h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-fg-muted">{t("landing.flowBody")}</p>
                <Link href="/routes" className={buttonClasses("secondary", "sm", "mt-6 h-8 rounded-full px-4")}>
                  {t("landing.flowCta")}
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              </div>
              <figure>
                <OrderFlow bins={FLOW_BINS} />
                <figcaption className="mt-3 text-center text-2xs text-fg-faint italic">{t("landing.flowCaption")}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="vision" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.visionEyebrow" title="landing.visionTitle" body="landing.visionBody" />
          <ul className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="surface rounded-lg p-6">
                <span className="grid size-9 place-items-center rounded-md border border-accent-line bg-accent-soft">
                  <Icon aria-hidden className="size-4 text-accent-strong" strokeWidth={1.75} />
                </span>
                <h3 className="mt-5 text-base font-medium text-fg">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="problem" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.problemEyebrow" title="landing.problemTitle" body="landing.problemBody" />
          <ul className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
            {PROBLEMS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="bg-ink-900 p-6">
                <Icon aria-hidden className="size-5 text-accent-strong" strokeWidth={1.75} />
                <h3 className="mt-4 text-base font-medium text-fg">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="modules" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.modulesEyebrow" title="landing.modulesTitle" body="landing.modulesBody" />
          <ul className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(({ icon: Icon, title, body, status, href }) => {
              const content = (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid size-9 place-items-center rounded-md border border-accent-line bg-accent-soft">
                      <Icon aria-hidden className="size-4 text-accent-strong" strokeWidth={1.75} />
                    </span>
                    <Badge tone={STATUS[status].tone}>{t(STATUS[status].label)}</Badge>
                  </div>
                  <h3 className="mt-5 text-base font-medium text-fg">{t(title)}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
                  {href ? (
                    <ArrowRight aria-hidden className="mt-5 size-4 text-fg-faint transition-transform group-hover:translate-x-1 group-hover:text-accent-strong" />
                  ) : null}
                </>
              );
              return (
                <li key={title}>
                  {href ? (
                    <Link href={href} className="surface group flex h-full flex-col rounded-lg p-6 transition-colors hover:border-accent-line">
                      {content}
                    </Link>
                  ) : (
                    <div className="surface flex h-full flex-col rounded-lg p-6">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section id="swaps" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.swapEyebrow" title="landing.swapTitle" body="landing.swapBody" />
          <ol className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {SWAP_STEPS.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className="bg-ink-900 p-6">
                <div className="flex items-center justify-between">
                  <Icon aria-hidden className="size-5 text-accent-strong" strokeWidth={1.75} />
                  <span className="num text-xs text-fg-faint">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-medium text-fg">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ol>
          <div className="surface mt-6 rounded-lg p-6">
            <h3 className="text-sm font-medium text-fg">{t("landing.principlesTitle")}</h3>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PRINCIPLES.map((key) => (
                <li key={key} className="flex gap-2.5 text-sm leading-snug text-fg-muted">
                  <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="ai" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <SectionHeading eyebrow="landing.aiEyebrow" title="landing.aiTitle" body="landing.aiBody" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="surface rounded-lg p-5">
                <h3 className="text-sm font-medium text-fg">{t("landing.aiDoesTitle")}</h3>
                <ul className="mt-4 space-y-3">
                  {AI_DOES.map((key) => (
                    <li key={key} className="flex gap-2.5 text-sm leading-snug text-fg-muted">
                      <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="surface rounded-lg p-5">
                <h3 className="text-sm font-medium text-fg">{t("landing.aiDoesntTitle")}</h3>
                <ul className="mt-4 space-y-3">
                  {AI_NEVER.map((key) => (
                    <li key={key} className="flex gap-2.5 text-sm leading-snug text-fg-muted">
                      <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-negative" />
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="roadmap" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.roadmapEyebrow" title="landing.roadmapTitle" body="landing.roadmapBody" />
          <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {ROADMAP.map(({ icon: Icon, title, tone, items }) => (
              <section key={title} aria-labelledby={title} className="surface rounded-lg p-6">
                <h3 id={title} className="flex items-center gap-2 text-sm font-medium text-fg">
                  <Icon aria-hidden className="size-4 text-fg-muted" strokeWidth={1.75} />
                  {t(title)}
                </h3>
                <ul className="mt-4 space-y-3">
                  {items.map((key) => (
                    <li key={key} className="flex gap-2.5 text-sm leading-snug text-fg-muted">
                      <Dot tone={tone} className="mt-1.5 shrink-0" />
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-10 pb-24 sm:px-6">
          <div className="hero-surface relative overflow-hidden rounded-xl border border-line-strong px-6 py-14 text-center sm:px-12">
            <GradientMesh variant="soft" />
            <div className="relative">
              <p className="text-xs font-medium tracking-wider text-accent-strong uppercase">{t("landing.statusEyebrow")}</p>
              <h2 className="mx-auto mt-3 max-w-2xl font-display text-3xl font-medium tracking-tight text-balance text-white">{t("landing.statusTitle")}</h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-fg-muted">{t("landing.statusBody")}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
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
