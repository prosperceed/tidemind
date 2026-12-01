import type { Metadata } from "next";
import { AuditView } from "@/features/admin/audit-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "Audit log" };

export default function Page() {
  return <AuditView />;
}
