"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { NAV_SECTIONS } from "./nav-items";

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label={t("nav.primary")} className="space-y-5">
      {NAV_SECTIONS.map((section) => (
        <div key={section.label}>
          <p className="px-2.5 pb-1.5 text-2xs font-medium tracking-wider text-fg-faint uppercase">{t(section.label)}</p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                      active ? "bg-white/[0.06] text-fg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]" : "text-fg-muted hover:bg-white/[0.03] hover:text-fg",
                    )}
                  >
                    <Icon aria-hidden className={cn("size-4", active ? "text-accent-strong" : "text-fg-faint group-hover:text-fg-muted")} strokeWidth={1.75} />
                    {t(item.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
