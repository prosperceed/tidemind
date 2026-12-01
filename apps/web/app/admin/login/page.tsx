import type { Metadata } from "next";
import { LoginView } from "@/features/admin/login-view";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return <LoginView />;
}
