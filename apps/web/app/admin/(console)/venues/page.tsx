import type { Metadata } from "next";
import { AdminVenuesView } from "@/features/admin/venues-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "Venues" };

export default function Page() {
  return <AdminVenuesView />;
}
