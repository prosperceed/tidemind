import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  Blocks,
  BookOpen,
  Check,
  Circle,
  CircleCheck,
  CircleDashed,
  Code2,
  Eye,
  FileSignature,
  Gauge,
  History,
  KeyRound,
  Layers,
  ListChecks,
  Network,
  Percent,
  Radio,
  Route,
  Scale,
  ScanSearch,
  SlidersHorizontal,
  TriangleAlert,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { REPO_URL } from "@/components/layout/app-shell";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
import { Badge, type Tone } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { OrderFlow, type FlowBin } from "@/features/landing/order-flow";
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
  { icon: Blocks, title: "landing.moduleContractsTitle", body: "landing.moduleContractsBody", status: "building" },
  { icon: Network, title: "landing.moduleApiTitle", body: "landing.moduleApiBody", status: "live" },
];

const SWAP_STEPS: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: ScanSearch, title: "landing.swapStep1Title", body: "landing.swapStep1Body" },
  { icon: ListChecks, title: "landing.swapStep2Title", body: "landing.swapStep2Body" },
  { icon: FileSignature, title: "landing.swapStep3Title", body: "landing.swapStep3Body" },
  { icon: CircleCheck, title: "landing.swapStep4Title", body: "landing.swapStep4Body" },
];

const PRINCIPLES: { icon: LucideIcon; label: MessageKey }[] = [
  { icon: KeyRound, label: "landing.principle1" },
  { icon: Eye, label: "landing.principle2" },
  { icon: Gauge, label: "landing.principle3" },
  { icon: Percent, label: "landing.principle4" },
];

const AI_DOES: MessageKey[] = ["landing.aiDoes1", "landing.aiDoes2", "landing.aiDoes3"];
const AI_NEVER: MessageKey[] = ["landing.aiDoesnt1", "landing.aiDoesnt2", "landing.aiDoesnt3"];

const ROADMAP: { title: MessageKey; icon: LucideIcon; iconClass: string; items: MessageKey[] }[] = [
  {
    title: "landing.roadmapNow",
    icon: CircleCheck,
    iconClass: "text-positive",
    items: ["landing.roadmapNow1", "landing.roadmapNow2", "landing.roadmapNow3", "landing.roadmapNow4", "landing.roadmapNow5"],
  },
  {
    title: "landing.roadmapNext",
    icon: CircleDashed,
    iconClass: "text-warning",
    items: ["landing.roadmapNext1", "landing.roadmapNext2", "landing.roadmapNext3", "landing.roadmapNext4", "landing.roadmapNext5"],
  },
  {
    title: "landing.roadmapLater",
    icon: Circle,
    iconClass: "text-fg-faint",
    items: ["landing.roadmapLater1", "landing.roadmapLater2", "landing.roadmapLater3", "landing.roadmapLater4", "landing.roadmapLater5"],
  },
];

/** Editorial section opener: a hairline rule, then title and lead side by side on wide screens. */
function SectionHeading({ index, eyebrow, title, body }: { index: string; eyebrow: MessageKey; title: MessageKey; body?: MessageKey }) {
  return (
    <div className="border-t border-line-strong pt-8">
      <p className="flex items-center gap-3 text-xs font-medium tracking-wider text-fg-faint uppercase">
        <span className="num text-accent-strong">{index}</span>
        <span aria-hidden className="h-px w-6 bg-line-strong" />
        {t(eyebrow)}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <h2 className="font-display text-3xl font-medium tracking-tight text-balance text-fg sm:text-4xl">{t(title)}</h2>
        {body ? <p className="text-base leading-relaxed text-pretty text-fg-muted lg:pt-1">{t(body)}</p> : null}
      </div>
    </div>
  );
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid size-9 place-items-center rounded-md border border-line-strong bg-ink-950">
      <Icon aria-hidden className="size-4 text-accent-strong" strokeWidth={1.75} />
    </span>
  );
}

const SECTION = "mx-auto max-w-6xl scroll-mt-8 px-4 py-16 sm:px-6 lg:py-20";

export default function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/" aria-label="Tidemind home" className="rounded-md">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-6 text-sm text-fg-muted md:flex">
            <a href="#vision" className="rounded-xs hover:text-fg">{t("landing.navVision")}</a>
            <a href="#modules" className="rounded-xs hover:text-fg">{t("landing.navModules")}</a>
            <a href="#swaps" className="rounded-xs hover:text-fg">{t("landing.navSwaps")}</a>
            <a href="#ai" className="rounded-xs hover:text-fg">{t("landing.navAi")}</a>
            <a href="#roadmap" className="rounded-xs hover:text-fg">{t("landing.navRoadmap")}</a>
          </nav>
          <Link href="/dashboard" className={buttonClasses("primary", "sm", "ml-auto")}>
            {t("common.openApp")}
          </Link>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        <section className="relative border-b border-line">
          <GradientMesh variant="soft" className="opacity-70" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:py-24">
            <div>
              <h1 className="font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
                {t("landing.heroTitle")}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-fg-muted sm:text-lg">{t("landing.heroBody")}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/routes" className={buttonClasses("primary", "md", "h-10 px-5")}>
                  {t("landing.heroPrimary")}
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
                <a href={`${REPO_URL}#readme`} className={buttonClasses("secondary", "md", "h-10 px-5")}>
                  <BookOpen aria-hidden className="size-4" />
                  {t("landing.heroSecondary")}
                </a>
              </div>
              <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-6 text-xs text-fg-muted">
                {HERO_FACTS.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-2">
                    <Icon aria-hidden className="size-3.5 text-accent-strong" strokeWidth={1.75} />
                    {t(label)}
                  </li>
                ))}
              </ul>
            </div>
            <figure className="rounded-md border border-line-strong bg-ink-950/70 p-5 backdrop-blur sm:p-6">
              <p className="mb-4 border-b border-line pb-3 text-xs font-medium text-fg">{t("landing.flowTitle")}</p>
              <OrderFlow bins={FLOW_BINS} />
              <figcaption className="mt-3 border-t border-line pt-3 text-2xs text-fg-faint">{t("landing.flowCaption")}</figcaption>
            </figure>
          </div>

          <dl className="relative mx-auto grid max-w-6xl grid-cols-2 border-t border-line lg:grid-cols-4">
            {STATS.map(({ value, label }, index) => (
              <div
                key={value}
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

        <section id="vision" className={SECTION}>
          <SectionHeading index="01" eyebrow="landing.visionEyebrow" title="landing.visionTitle" body="landing.visionBody" />
          <ul className="mt-12 grid grid-cols-1 border-y border-line md:grid-cols-3">
            {AUDIENCES.map(({ icon, title, body }, index) => (
              <li key={title} className={cn("py-8 md:px-8", index > 0 && "border-t border-line md:border-t-0 md:border-l", index === 0 && "md:pl-0")}>
                <IconTile icon={icon} />
                <h3 className="mt-5 text-base font-medium text-fg">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="problem" className={SECTION}>
          <SectionHeading index="02" eyebrow="landing.problemEyebrow" title="landing.problemTitle" body="landing.problemBody" />
          <ul className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-3">
            {PROBLEMS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="bg-ink-900 p-6">
                <Icon aria-hidden className="size-5 text-accent-strong" strokeWidth={1.75} />
                <h3 className="mt-4 text-base font-medium text-fg">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="modules" className={SECTION}>
          <SectionHeading index="03" eyebrow="landing.modulesEyebrow" title="landing.modulesTitle" body="landing.modulesBody" />
          <ul className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(({ icon, title, body, status, href }) => {
              const content = (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <IconTile icon={icon} />
                    <Badge tone={STATUS[status].tone}>{t(STATUS[status].label)}</Badge>
                  </div>
                  <h3 className="mt-5 flex items-center gap-2 text-base font-medium text-fg">
                    {t(title)}
                    {href ? (
                      <ArrowRight aria-hidden className="size-3.5 text-fg-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent-strong" />
                    ) : null}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
                </>
              );
              return (
                <li key={title} className="bg-ink-900">
                  {href ? (
                    <Link href={href} className="group block h-full p-6 transition-colors hover:bg-ink-850">
                      {content}
                    </Link>
                  ) : (
                    <div className="h-full p-6">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section id="swaps" className={SECTION}>
          <SectionHeading index="04" eyebrow="landing.swapEyebrow" title="landing.swapTitle" body="landing.swapBody" />
          <ol className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
            <h3 className="text-sm font-medium tracking-wider text-fg-faint uppercase">{t("landing.principlesTitle")}</h3>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {PRINCIPLES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex gap-3 text-sm leading-snug text-fg-muted">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" strokeWidth={1.75} />
                  {t(label)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="ai" className={SECTION}>
          <SectionHeading index="05" eyebrow="landing.aiEyebrow" title="landing.aiTitle" body="landing.aiBody" />
          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
            <div className="bg-ink-900 p-6">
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
            <div className="bg-ink-900 p-6">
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
        </section>

        <section id="roadmap" className={SECTION}>
          <SectionHeading index="06" eyebrow="landing.roadmapEyebrow" title="landing.roadmapTitle" body="landing.roadmapBody" />
          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-3">
            {ROADMAP.map(({ title, icon: Icon, iconClass, items }) => (
              <section key={title} aria-label={t(title)} className="bg-ink-900 p-6">
                <h3 className="flex items-center gap-2 text-sm font-medium text-fg">
                  <Icon aria-hidden className={cn("size-4", iconClass)} strokeWidth={1.75} />
                  {t(title)}
                </h3>
                <ul className="mt-5 divide-y divide-line border-t border-line">
                  {items.map((key) => (
                    <li key={key} className="py-3 text-sm leading-snug text-fg-muted">
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
          <div className="relative overflow-hidden rounded-md border border-line-strong bg-ink-900">
            <GradientMesh variant="soft" className="opacity-60" />
            <div className="relative grid items-center gap-8 px-6 py-12 sm:px-12 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <p className="text-xs font-medium tracking-wider text-accent-strong uppercase">{t("landing.statusEyebrow")}</p>
                <h2 className="mt-3 max-w-2xl font-display text-3xl font-medium tracking-tight text-balance text-white">{t("landing.statusTitle")}</h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-fg-muted">{t("landing.statusBody")}</p>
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
