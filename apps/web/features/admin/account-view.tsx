"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminPasswordSchema } from "@tidemind/schemas";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { useClient } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { useAdminSession } from "./session-provider";
import { InlineError, RoleBadge, formatDateTime } from "./shared";

export function AccountView() {
  const id = useId();
  const router = useRouter();
  const { client } = useClient();
  const { me, refresh, handleError } = useAdminSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);
  const forced = me.user.mustChangePassword;

  const policy = AdminPasswordSchema.safeParse(next);
  const policyError = touched && next && !policy.success ? (policy.error.issues[0]?.message ?? null) : null;
  const mismatch = touched && confirm.length > 0 && confirm !== next ? t("admin.account.mismatch") : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!policy.success || confirm !== next || !current) return;
    setSaving(true);
    setError(null);
    try {
      await client.call("adminChangePassword", { body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setConfirm("");
      setTouched(false);
      setDone(true);
      await refresh();
      if (forced) router.replace("/admin");
    } catch (caught) {
      handleError(caught);
      setError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={t("admin.account.title")} description={t("admin.account.description")} />
      {forced ? (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2.5 text-xs text-warning">
          <ShieldAlert aria-hidden className="size-4 shrink-0" />
          {t("admin.account.mustChange")}
        </p>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Panel title={t("admin.account.profile")}>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-fg-faint">{t("admin.users.name")}</dt>
              <dd className="text-fg">{me.user.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-faint">{t("admin.users.email")}</dt>
              <dd className="text-fg">{me.user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-faint">{t("admin.users.role")}</dt>
              <dd className="mt-1">
                <RoleBadge role={me.user.role} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-faint">{t("admin.account.session")}</dt>
              <dd className="num text-fg-muted">{formatDateTime(me.sessionExpiresAt)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title={t("admin.account.changePassword")} description={t("admin.account.passwordRules")}>
          <form onSubmit={submit} noValidate className="space-y-4">
            <input type="email" autoComplete="username" value={me.user.email} readOnly hidden />
            <Field id={`${id}-current`} label={t("admin.account.currentPassword")}>
              <Input id={`${id}-current`} type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
            </Field>
            <Field id={`${id}-new`} label={t("admin.account.newPassword")} error={policyError}>
              <Input
                id={`${id}-new`}
                type="password"
                autoComplete="new-password"
                value={next}
                invalid={Boolean(policyError)}
                aria-describedby={policyError ? `${id}-new-error` : undefined}
                onChange={(event) => setNext(event.target.value)}
              />
            </Field>
            <Field id={`${id}-confirm`} label={t("admin.account.confirmPassword")} error={mismatch}>
              <Input
                id={`${id}-confirm`}
                type="password"
                autoComplete="new-password"
                value={confirm}
                invalid={Boolean(mismatch)}
                aria-describedby={mismatch ? `${id}-confirm-error` : undefined}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </Field>
            <InlineError error={error} />
            {done ? (
              <p role="status" className="rounded-md border border-positive/25 bg-positive-soft px-3 py-2 text-xs text-positive">
                {t("admin.account.changed")}
              </p>
            ) : null}
            <Button type="submit" variant="primary" size="sm" loading={saving} disabled={!current || !next || !confirm}>
              {saving ? t("admin.account.submitting") : t("admin.account.submit")}
            </Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
