"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ServerCog } from "lucide-react";
import { TidemindApiError } from "@tidemind/sdk";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useClient } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { InlineError } from "./shared";

/** Only same-console paths are allowed as a post-login destination. */
function safeNext(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && /^\/admin(\/[\w-]*)*$/.test(next) && next !== "/admin/login" ? next : "/admin";
}

type Gate = "checking" | "form" | "not-configured";

export function LoginView() {
  const id = useId();
  const router = useRouter();
  const { client } = useClient();
  const [gate, setGate] = useState<Gate>("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    client
      .call("adminMe")
      .then(() => router.replace(safeNext() as "/admin"))
      .catch((caught: unknown) => {
        setGate(caught instanceof TidemindApiError && caught.code === "NOT_CONFIGURED" ? "not-configured" : "form");
      });
  }, [client, router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await client.call("adminLogin", { body: { email, password } });
      router.replace((data.user.mustChangePassword ? "/admin/account" : safeNext()) as "/admin");
    } catch (caught) {
      if (caught instanceof TidemindApiError && caught.code === "NOT_CONFIGURED") setGate("not-configured");
      setError(caught);
      setPassword("");
      setSubmitting(false);
    }
  };

  return (
    <main id="main" className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <GradientMesh variant="soft" />
      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="surface rounded-lg bg-ink-900/80 p-6 backdrop-blur">
          {gate === "checking" ? (
            <div aria-busy="true" aria-label={t("common.loading")}>
              <SkeletonRows rows={4} />
            </div>
          ) : gate === "not-configured" ? (
            <div className="space-y-3">
              <ServerCog aria-hidden className="size-5 text-warning" />
              <h1 className="text-sm font-medium text-fg">{t("admin.login.notConfiguredTitle")}</h1>
              <p className="text-xs leading-relaxed text-fg-muted">{t("admin.login.notConfiguredBody")}</p>
              <pre className="num overflow-x-auto rounded-md border border-line bg-ink-950 p-3 text-2xs leading-relaxed text-fg-muted">
                {"pnpm db:migrate\npnpm admin:create --email you@example.com --name \"Your Name\""}
              </pre>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <div>
                <h1 className="flex items-center gap-2 text-sm font-medium text-fg">
                  <LockKeyhole aria-hidden className="size-4 text-fg-muted" />
                  {t("admin.login.title")}
                </h1>
                <p className="mt-1 text-xs text-fg-faint">{t("admin.login.subtitle")}</p>
              </div>
              <Field id={`${id}-email`} label={t("admin.login.email")}>
                <Input id={`${id}-email`} type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </Field>
              <Field id={`${id}-password`} label={t("admin.login.password")}>
                <Input
                  id={`${id}-password`}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
              <InlineError error={error} />
              <Button type="submit" variant="primary" className="w-full" loading={submitting} disabled={!email || !password}>
                {submitting ? t("admin.login.submitting") : t("admin.login.submit")}
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
