"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AdminMe } from "@tidemind/schemas";
import { TidemindApiError } from "@tidemind/sdk";
import { useClient } from "@/lib/api/use-api";

type AdminSession = {
  me: AdminMe;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Call when any admin request fails, so expired sessions go back to sign-in. */
  handleError: (error: unknown) => void;
};

const AdminSessionContext = createContext<AdminSession | null>(null);

export function useAdminSession(): AdminSession {
  const session = useContext(AdminSessionContext);
  if (!session) throw new Error("useAdminSession must be used inside AdminSessionProvider");
  return session;
}

export type SessionState = { status: "loading" } | { status: "ready"; me: AdminMe } | { status: "error"; error: TidemindApiError };

/**
 * Loads the signed-in admin once for the whole console. Unauthenticated
 * visitors go to sign-in; admins with a temporary password go to their
 * account page until they change it. The server enforces the same rules.
 */
export function AdminSessionProvider({ children, fallback }: { children: ReactNode; fallback: (state: SessionState) => ReactNode }) {
  const { client } = useClient();
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const toLogin = useCallback(() => {
    router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [pathname, router]);

  const settle = useCallback(
    (promise: Promise<{ data: AdminMe }>) =>
      promise
        .then(({ data }) => setState({ status: "ready", me: data }))
        .catch((error: unknown) => {
          if (error instanceof TidemindApiError && error.code === "UNAUTHORIZED") {
            toLogin();
            return;
          }
          setState({
            status: "error",
            error: error instanceof TidemindApiError ? error : new TidemindApiError({ code: "INTERNAL_ERROR", message: String(error) }),
          });
        }),
    [toLogin],
  );

  const load = useCallback(() => settle(client.call("adminMe")), [client, settle]);

  useEffect(() => {
    void settle(client.call("adminMe"));
  }, [client, settle]);

  const mustChange = state.status === "ready" && state.me.user.mustChangePassword;
  useEffect(() => {
    if (mustChange && pathname !== "/admin/account") router.replace("/admin/account");
  }, [mustChange, pathname, router]);

  const value = useMemo<AdminSession | null>(() => {
    if (state.status !== "ready") return null;
    return {
      me: state.me,
      refresh: load,
      signOut: async () => {
        await client.call("adminLogout", { body: {} }).catch(() => undefined);
        router.replace("/admin/login");
      },
      handleError: (error) => {
        if (error instanceof TidemindApiError && error.code === "UNAUTHORIZED") toLogin();
      },
    };
  }, [client, load, router, state, toLogin]);

  if (!value) return <>{fallback(state)}</>;
  return <AdminSessionContext.Provider value={value}>{children}</AdminSessionContext.Provider>;
}
