import type { Metadata } from "next";
import { AdminAiView } from "@/features/admin/ai-view";

/** Session-gated client page; see docs/admin.md. Opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: "AI controls" };

export default function Page() {
  return <AdminAiView />;
}
