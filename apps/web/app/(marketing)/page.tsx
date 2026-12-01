import Link from "next/link";
import {
  ArrowRight,
  Ban,
  BookOpen,
  Check,
  GitBranch,
  History,
  Layers,
  Route,
  SlidersHorizontal,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { REPO_URL } from "@/components/layout/app-shell";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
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

const PROBLEMS: { icon: LucideIcon; title: MessageKey; body: MessageKey }[] = [
  { icon: Layers, title: "landing.problem1Title", body: "landing.problem1Body" },
  { icon: TriangleAlert, title: "landing.problem2Title", body: "landing.problem2Body" },
  { icon: Users, title: "landing.problem3Title", body: "landing.problem3Body" },
];

const MODULES: { icon: LucideIcon; title: MessageKey; body: MessageKey; href: "/routes" | "/quoting" | "/simulator" }[] = [
  { icon: Route, title: "landing.routerTitle", body: "landing.routerBody", href: "/routes" },
  { icon: SlidersHorizontal, title: "landing.quotingTitle", body: "landing.quotingBody", href: "/quoting" },
  { icon: History, title: "landing.simulatorTitle", body: "landing.simulatorBody", href: "/simulator" },
];

const AI_DOES: MessageKey[] = ["landing.aiDoes1", "landing.aiDoes2", "landing.aiDoes3"];
const AI_NEVER: MessageKey[] = ["landing.aiDoesnt1", "landing.aiDoesnt2", "landing.aiDoesnt3"];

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
          <a href="#how" className="rounded-xs hover:text-fg">{t("landing.navHow")}</a>
          <a href="#modules" className="rounded-xs hover:text-fg">{t("landing.navModules")}</a>
          <a href="#ai" className="rounded-xs hover:text-fg">{t("landing.navAi")}</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <a href={REPO_URL} className={buttonClasses("ghost", "sm", "hidden sm:inline-flex")}>
            <GitBranch aria-hidden className="size-3.5" />
            {t("common.github")}
          </a>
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
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs text-fg-muted backdrop-blur">
                <span aria-hidden className="size-1.5 rounded-full bg-positive" />
                {t("landing.eyebrow")}
              </p>
              <h1 className="mx-auto mt-6 max-w-3xl font-display text-4xl font-medium tracking-tight text-balance text-white sm:text-6xl">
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

        <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="landing.problemEyebrow" title="landing.problemTitle" body="landing.problemBody" />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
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
          <SectionHeading eyebrow="landing.modulesEyebrow" title="landing.modulesTitle" />
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {MODULES.map(({ icon: Icon, title, body, href }, index) => (
              <li key={title}>
                <Link href={href} className="surface group flex h-full flex-col rounded-lg p-6 transition-colors hover:border-accent-line">
                  <div className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded-md border border-accent-line bg-accent-soft">
                      <Icon aria-hidden className="size-4 text-accent-strong" strokeWidth={1.75} />
                    </span>
                    <span className="num text-xs text-fg-faint">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-base font-medium text-fg">{t(title)}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-fg-muted">{t(body)}</p>
                  <ArrowRight aria-hidden className="mt-5 size-4 text-fg-faint transition-transform group-hover:translate-x-1 group-hover:text-accent-strong" />
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section id="ai" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <SectionHeading eyebrow="landing.aiEyebrow" title="landing.aiTitle" body="landing.aiBody" />
            <div className="grid gap-4 sm:grid-cols-2">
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
