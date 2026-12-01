import { History, Layers, LayoutDashboard, Radar, Route, Settings2, SlidersHorizontal, type LucideIcon } from "lucide-react";
import type { Route as AppRoute } from "next";
import type { MessageKey } from "@/lib/i18n";

export type NavItem = { href: AppRoute; label: MessageKey; icon: LucideIcon };
export type NavSection = { label: MessageKey; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "nav.sectionMarket",
    items: [
      { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
      { href: "/venues", label: "nav.venues", icon: Layers },
      { href: "/insights", label: "nav.insights", icon: Radar },
    ],
  },
  {
    label: "nav.sectionTools",
    items: [
      { href: "/routes", label: "nav.routes", icon: Route },
      { href: "/simulator", label: "nav.simulator", icon: History },
      { href: "/quoting", label: "nav.quoting", icon: SlidersHorizontal },
    ],
  },
  {
    label: "nav.sectionAccount",
    items: [{ href: "/settings", label: "nav.settings", icon: Settings2 }],
  },
];
