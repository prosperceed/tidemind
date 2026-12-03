"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, UserPlus } from "lucide-react";
import { AdminRoleSchema, type AdminRole, type AdminTemporaryPassword, type AdminUser } from "@tidemind/schemas";
import { PageHeader } from "@/components/layout/page-header";
import { ApiErrorState } from "@/components/states/api-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useApiQuery, useClient } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { useAdminSession } from "./session-provider";
import { InlineError, RoleBadge, UserStatusBadge, formatDateTime } from "./shared";

/** Shows a one-time password. Cannot be dismissed by accident; the value is dropped on close. */
function TemporaryPasswordDialog({ result, onDone }: { result: AdminTemporaryPassword; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog
      open
      dismissible={false}
      onClose={onDone}
      title={t("admin.users.tempTitle", { email: result.user.email })}
      description={t("admin.users.tempBody")}
      footer={
        <Button size="sm" variant="primary" onClick={onDone}>
          {t("admin.users.tempDone")}
        </Button>
      }
    >
      <div className="flex items-center gap-2">
        <code className="num flex-1 rounded-md border border-line-strong bg-ink-950 px-3 py-2.5 text-sm tracking-wide text-fg select-all">
          {result.temporaryPassword}
        </code>
        <Button
          size="sm"
          aria-label={copied ? t("common.copied") : t("common.copy")}
          icon={copied ? <Check aria-hidden className="size-3.5 text-positive" /> : <Copy aria-hidden className="size-3.5" />}
          onClick={async () => {
            await navigator.clipboard.writeText(result.temporaryPassword);
            setCopied(true);
          }}
        />
      </div>
    </Dialog>
  );
}

function CreateUserDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (result: AdminTemporaryPassword) => void }) {
  const id = useId();
  const { client } = useClient();
  const { handleError } = useAdminSession();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AdminRole>("viewer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { data } = await client.call("adminCreateUser", { body: { email, name, role } });
      onCreated(data);
    } catch (caught) {
      handleError(caught);
      setError(caught);
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title={t("admin.users.addTitle")}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id={`${id}-name`} label={t("admin.users.name")}>
          <Input id={`${id}-name`} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field id={`${id}-email`} label={t("admin.users.email")}>
          <Input id={`${id}-email`} type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field id={`${id}-role`} label={t("admin.users.role")} hint={t(`admin.roleHints.${role}`)}>
          <Select id={`${id}-role`} value={role} aria-describedby={`${id}-role-hint`} onChange={(event) => setRole(event.target.value as AdminRole)}>
            {AdminRoleSchema.options.map((value) => (
              <option key={value} value={value}>
                {t(`admin.roles.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        <InlineError error={error} />
        <div className="flex justify-end gap-2 pt-1">
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t("admin.cancel")}
          </Button>
          <Button type="submit" size="sm" variant="primary" loading={saving} disabled={!email || !name}>
            {saving ? t("admin.users.creating") : t("admin.users.create")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

type Pending = { kind: "reset" | "disable"; user: AdminUser } | null;

export function UsersView() {
  const users = useApiQuery("adminUsers");
  const { client } = useClient();
  const { me, handleError } = useAdminSession();
  const [items, setItems] = useState<AdminUser[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<AdminTemporaryPassword | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (users.error) handleError(users.error);
  }, [handleError, users.error]);

  const rows = items ?? users.data?.items ?? null;
  const replace = (user: AdminUser) => setItems((rows ?? []).map((row) => (row.id === user.id ? user : row)));

  const update = async (user: AdminUser, change: { role?: AdminRole; status?: "active" | "disabled" }) => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await client.call("adminUpdateUser", { body: { id: user.id, ...change } });
      replace(data);
      setPending(null);
    } catch (caught) {
      handleError(caught);
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const reset = async (user: AdminUser) => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await client.call("adminResetPassword", { body: { id: user.id } });
      replace(data.user);
      setPending(null);
      setSecret(data);
    } catch (caught) {
      handleError(caught);
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("admin.users.title")}
        description={t("admin.users.description")}
        actions={
          <Button variant="primary" size="sm" icon={<UserPlus aria-hidden className="size-3.5" />} onClick={() => setCreating(true)}>
            {t("admin.users.add")}
          </Button>
        }
      />
      {error && !pending ? (
        <div className="mb-4">
          <InlineError error={error} />
        </div>
      ) : null}
      <Panel bodyClassName="p-0">
        {!rows ? (
          users.status === "error" ? <ApiErrorState error={users.error} onRetry={users.refetch} /> : <SkeletonRows rows={5} className="p-4" />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <caption className="sr-only">{t("admin.users.title")}</caption>
              <thead>
                <tr className="border-b border-line text-2xs text-fg-faint">
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.users.name")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.users.role")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.users.status")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.users.lastLogin")}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">{t("admin.users.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => {
                  const self = user.id === me.user.id;
                  return (
                    <tr key={user.id} className="border-b border-line last:border-0">
                      <th scope="row" className="px-4 py-3 font-normal">
                        <p className="flex items-center gap-2 font-medium text-fg">
                          {user.name}
                          {self ? <Badge tone="neutral">{t("admin.users.you")}</Badge> : null}
                        </p>
                        <p className="text-2xs text-fg-faint">{user.email}</p>
                        {user.mustChangePassword ? <p className="mt-1 text-2xs text-warning">{t("admin.users.pendingChange")}</p> : null}
                      </th>
                      <td className="px-4 py-3">
                        {self ? (
                          <RoleBadge role={user.role} />
                        ) : (
                          <Select
                            aria-label={t("admin.users.changeRoleFor", { email: user.email })}
                            value={user.role}
                            disabled={busy}
                            className="h-8 w-36 text-xs"
                            onChange={(event) => void update(user, { role: event.target.value as AdminRole })}
                          >
                            {AdminRoleSchema.options.map((value) => (
                              <option key={value} value={value}>
                                {t(`admin.roles.${value}`)}
                              </option>
                            ))}
                          </Select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <UserStatusBadge status={user.status} />
                      </td>
                      <td className="num px-4 py-3 text-xs text-fg-faint">{formatDateTime(user.lastLoginAt)}</td>
                      <td className="px-4 py-3">
                        {self ? null : (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("admin.users.resetFor", { email: user.email })}
                              icon={<KeyRound aria-hidden className="size-3" />}
                              onClick={() => setPending({ kind: "reset", user })}
                            >
                              {t("admin.users.resetPassword")}
                            </Button>
                            {user.status === "active" ? (
                              <Button size="sm" variant="danger" aria-label={t("admin.users.disableFor", { email: user.email })} onClick={() => setPending({ kind: "disable", user })}>
                                {t("admin.users.disable")}
                              </Button>
                            ) : (
                              <Button size="sm" loading={busy} aria-label={t("admin.users.enableFor", { email: user.email })} onClick={() => void update(user, { status: "active" })}>
                                {t("admin.users.enable")}
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {creating ? (
        <CreateUserDialog
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setItems([...(rows ?? []), result.user]);
            setCreating(false);
            setSecret(result);
          }}
        />
      ) : null}

      {pending ? (
        <Dialog
          open
          tone="danger"
          onClose={() => {
            setPending(null);
            setError(null);
          }}
          title={
            pending.kind === "reset"
              ? t("admin.users.resetTitle", { email: pending.user.email })
              : t("admin.users.disableTitle", { email: pending.user.email })
          }
          description={pending.kind === "reset" ? t("admin.users.resetBody") : t("admin.users.disableBody")}
          footer={
            <>
              <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
                {t("admin.cancel")}
              </Button>
              <Button
                size="sm"
                variant="danger"
                loading={busy}
                onClick={() => void (pending.kind === "reset" ? reset(pending.user) : update(pending.user, { status: "disabled" }))}
              >
                {pending.kind === "reset" ? t("admin.users.resetPassword") : t("admin.users.disable")}
              </Button>
            </>
          }
        >
          {error ? <InlineError error={error} /> : null}
        </Dialog>
      ) : null}

      {secret ? <TemporaryPasswordDialog result={secret} onDone={() => setSecret(null)} /> : null}
    </>
  );
}
