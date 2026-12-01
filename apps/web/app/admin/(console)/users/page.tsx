import type { Metadata } from "next";
import { UsersView } from "@/features/admin/users-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "Users" };

export default function Page() {
  return <UsersView />;
}
