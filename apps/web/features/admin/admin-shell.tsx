"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Cpu,
  Database,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AdminRole } from "@tidemind/schemas";
import { ApiErrorState } from "@/components/states/api-error";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { t, type MessageKey } from "@/lib/i18n";
import { AdminSessionProvider, useAdminSession } from "./session-provider";
import { RoleBadge, hasRole } from "./shared";

type NavItem = { href: Route; label: MessageKey; icon: LucideIcon; minRole: AdminRole };

const NAV: NavItem[] = [
  { href: "/admin", label: "admin.nav.overview", icon: LayoutDashboard, minRole: "viewer" },
  { href: "/admin/venues", label: "admin.nav.venues", icon: Layers, minRole: "viewer" },
  { href: "/admin/ai", label: "admin.nav.ai", icon: Cpu, minRole: "viewer" },
  { href: "/admin/users", label: "admin.nav.users", icon: Users, minRole: "owner" },
  { href: "/admin/audit", label: "admin.nav.audit", icon: ScrollText, minRole: "viewer" },
  { href: "/admin/account", label: "admin.nav.account", icon: UserCog, minRole: "viewer" },
];

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { me } = useAdminSession();
  const locked = me.user.mustChangePassword;
  return (
    <nav aria-label={t("admin.consoleLabel")}>
      <ul className="space-y-0.5">
        {NAV.filter((item) => hasRole(me.user.role, item.minRole)).map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          const disabled = locked && item.href !== "/admin/account";
          const Icon = item.icon;
          const classes = cn(
            "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
            active ? "bg-white/[0.06] text-fg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]" : "text-fg-muted hover:bg-white/[0.03] hover:text-fg",
            disabled && "pointer-events-none opacity-40",
          );
          return (
            <li key={item.href}>
              {disabled ? (
                <span aria-disabled className={classes}>
                  <Icon aria-hidden className="size-4 text-fg-faint" strokeWidth={1.75} />
                  {t(item.label)}
                </span>
              ) : (
                <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={classes}>
                  <Icon aria-hidden className={cn("size-4", active ? "text-accent-strong" : "text-fg-faint")} strokeWidth={1.75} />
                  {t(item.label)}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function UserCard() {
  const { me, signOut } = useAdminSession();
  const [signingOut, setSigningOut] = useState(false);
  return (
    <div className="space-y-2 border-t border-line p-3">
      <div className="min-w-0 px-1">
        <p className="truncate text-xs font-medium text-fg">{me.user.name}</p>
        <p className="truncate text-2xs text-fg-faint">{me.user.email}</p>
        <div className="mt-1.5">
          <RoleBadge role={me.user.role} />
        </div>
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="w-full justify-start"
        loading={signingOut}
        icon={<LogOut aria-hidden className="size-3.5" />}
        onClick={async () => {
          setSigningOut(true);
          await signOut();
        }}
      >
        {signingOut ? t("admin.signingOut") : t("admin.signOut")}
      </Button>
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-line px-4">
        <Logo />
        <Badge tone="neutral">
          <ShieldCheck aria-hidden className="size-3" />
          {t("admin.title")}
        </Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <AdminNav onNavigate={onNavigate} />
        <Link href="/dashboard" className="mt-6 flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-fg-faint hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" strokeWidth={1.75} />
          {t("admin.backToApp")}
        </Link>
      </div>
      <UserCard />
    </div>
  );
}

function ConsoleFrame({ children }: { children: ReactNode }) {
  const { me } = useAdminSession();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-ink-900/70 lg:block">
        <Sidebar />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-ink-950/85 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            className="grid size-8 place-items-center rounded-md text-fg-muted hover:bg-white/[0.05] hover:text-fg lg:hidden"
            aria-label={t("common.menu")}
          >
            <Menu aria-hidden className="size-4.5" />
          </button>
          <span className="text-sm font-medium text-fg lg:hidden">{t("admin.consoleLabel")}</span>
          {me.storage === "memory" ? (
            <Badge tone="warning" className="ml-auto" title={t("admin.devStoreHint")}>
              <Database aria-hidden className="size-3" />
              {t("admin.devStore")}
            </Badge>
          ) : null}
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      <dialog
        ref={dialogRef}
        aria-label={t("admin.consoleLabel")}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-ink-900 p-0 text-fg backdrop:bg-black/60"
      >
        <button type="button" onClick={close} aria-label={t("common.close")} className="absolute top-3.5 right-3 grid size-7 place-items-center rounded-md text-fg-faint hover:text-fg">
          <X aria-hidden className="size-4" />
        </button>
        <Sidebar onNavigate={close} />
      </dialog>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminSessionProvider
      fallback={(state) => (
        <div className="grid min-h-dvh place-items-center px-4">
          {state.status === "error" ? (
            <div className="surface w-full max-w-md rounded-lg">
              <ApiErrorState error={state.error} />
            </div>
          ) : (
            <div className="w-full max-w-md" aria-busy="true" aria-label={t("common.loading")}>
              <SkeletonRows rows={4} />
            </div>
          )}
        </div>
      )}
    >
      <ConsoleFrame>{children}</ConsoleFrame>
    </AdminSessionProvider>
  );
}
