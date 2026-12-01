import type { Metadata } from "next";
import { AccountView } from "@/features/admin/account-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <AccountView />;
}
