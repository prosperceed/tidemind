import type { Metadata } from "next";
import { OverviewView } from "@/features/admin/overview-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <OverviewView />;
}
