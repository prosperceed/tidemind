import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { OfflineBanner } from "@/components/states/offline-banner";
import { WalletButton } from "@/components/wallet/wallet-button";
import { t } from "@/lib/i18n";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";
import { NetworkSwitch } from "./network-switch";

export const REPO_URL = "https://github.com/prosperceed/tidemind";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-ink-900/60 lg:flex">
        <div className="flex h-14 items-center border-b border-line px-4">
          <Link href="/" aria-label="Tidemind home" className="rounded-md">
            <Logo />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <NavLinks />
        </div>
        <div className="border-t border-line p-3">
          <a
            href={`${REPO_URL}#readme`}
            className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-fg-muted hover:bg-white/[0.03] hover:text-fg"
          >
            <BookOpen aria-hidden className="size-4 text-fg-faint" strokeWidth={1.75} />
            {t("common.docs")}
          </a>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <OfflineBanner />
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-ink-950/80 px-4 backdrop-blur-md sm:px-6">
          <MobileNav />
          <Link href="/" aria-label="Tidemind home" className="rounded-md lg:hidden">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden sm:block">
              <NetworkSwitch />
            </div>
            <WalletButton />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
