"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Account = {
  id: string;
  username: string;
  createdAt: string;
  disabledAt: string | null;
  status: "active" | "disabled";
  isSuperAdmin: boolean;
};

type Invite = {
  id: string;
  createdAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  usedByUsername: string | null;
  status: "pending" | "used" | "revoked";
  canCopyLink: boolean;
};

type Props = {
  initialUsers: Account[];
  initialRegistrationEnabled: boolean;
  initialInvites: Invite[];
};

async function readError(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? null;
  } catch {
    return null;
  }
}

export function AccountAdmin({ initialUsers, initialRegistrationEnabled, initialInvites }: Props) {
  const t = useTranslations("accountAdmin");
  const [users, setUsers] = useState(initialUsers);
  const [enabled, setEnabled] = useState(initialRegistrationEnabled);
  const [invites, setInvites] = useState(initialInvites);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copyingInviteId, setCopyingInviteId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");

  async function toggleRegistration() {
    setPending("registration");
    setError(null);
    try {
      const response = await fetch("/api/admin/registration", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });
      if (!response.ok) throw new Error((await readError(response)) ?? t("error"));
      const body = (await response.json()) as { enabled: boolean };
      setEnabled(body.enabled);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setPending(null);
    }
  }

  async function createInvite() {
    setPending("invite");
    setError(null);
    try {
      const response = await fetch("/api/admin/invites", { method: "POST" });
      if (!response.ok) throw new Error((await readError(response)) ?? t("error"));
      const body = (await response.json()) as { invite: Invite; url: string };
      setInvites((current) => [body.invite, ...current]);
      setCreatedUrl(body.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setPending(null);
    }
  }

  async function copyUrl() {
    if (!createdUrl) return;
    await navigator.clipboard.writeText(createdUrl).catch(() => undefined);
  }

  async function copyInviteLink(invite: Invite) {
    if (!invite.canCopyLink || copyingInviteId) return;
    setCopyingInviteId(invite.id);
    setCopiedInviteId(null);
    setError(null);
    try {
      const response = await fetch(`/api/admin/invites/${invite.id}/link`);
      const body = (await response.json().catch(() => null)) as
        | { url?: string; error?: { code?: string } }
        | null;
      if (!response.ok) {
        setError(
          body?.error?.code === "invite_link_unavailable"
            ? t("copyUnavailable")
            : t("copyFailed"),
        );
        return;
      }
      if (!body?.url) {
        setError(t("copyFailed"));
        return;
      }
      await navigator.clipboard.writeText(body.url);
      setCopiedInviteId(invite.id);
    } catch {
      setError(t("copyFailed"));
    } finally {
      setCopyingInviteId(null);
    }
  }

  async function revokeInvite(id: string) {
    setPending(id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/invites/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error((await readError(response)) ?? t("error"));
      setInvites((current) =>
        current.map((invite) => (invite.id === id ? { ...invite, status: "revoked", revokedAt: new Date().toISOString() } : invite)),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setPending(null);
    }
  }

  async function toggleUser(user: Account) {
    setPending(user.id);
    setError(null);
    try {
      const disabled = user.status === "active";
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ disabled }),
      });
      if (!response.ok) throw new Error((await readError(response)) ?? t("error"));
      const body = (await response.json()) as { user: Account };
      setUsers((current) => current.map((item) => (item.id === user.id ? body.user : item)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setPending(null);
    }
  }

  async function deleteUser() {
    if (!deleting || deleteConfirmation !== deleting.username) return;
    setPending(deleting.id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${deleting.id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      if (!response.ok) throw new Error((await readError(response)) ?? t("error"));
      setUsers((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      setDeleteConfirmation("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>

      {error ? <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">{error}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("registrationTitle")}</CardTitle>
          <CardDescription>{t("registrationDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant={enabled ? "success" : "warning"}>
            {enabled ? t("registrationEnabled") : t("registrationDisabled")}
          </Badge>
          <Button
            variant={enabled ? "outline" : "default"}
            onClick={toggleRegistration}
            disabled={pending === "registration"}
            data-testid="registration-toggle"
          >
            {enabled ? t("disableRegistration") : t("enableRegistration")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("invitesTitle")}</CardTitle>
          <CardDescription>{t("invitesDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={createInvite} disabled={pending === "invite"} data-testid="create-invite">
            {t("createInvite")}
          </Button>
          {createdUrl ? (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">{t("inviteCreated")}</p>
              <Input readOnly value={createdUrl} onFocus={(event) => event.currentTarget.select()} />
              <Button size="sm" variant="outline" onClick={copyUrl}>
                {t("copy")}
              </Button>
            </div>
          ) : null}
          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noInvites")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">{t("created")}</th>
                    <th className="py-2 pr-3">{t("status")}</th>
                    <th className="py-2 pr-3">{t("usedBy")}</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {invites.map((invite) => (
                    <tr key={invite.id} className="border-b last:border-0" data-invite-id={invite.id}>
                      <td className="py-2 pr-3">{new Date(invite.createdAt).toLocaleDateString()}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={invite.status === "pending" ? "success" : "secondary"}>
                          {t(invite.status)}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3">{invite.usedByUsername ?? "—"}</td>
                      <td className="py-2 text-right">
                        {invite.status === "pending" ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyInviteLink(invite)}
                              disabled={!invite.canCopyLink || copyingInviteId === invite.id}
                              title={invite.canCopyLink ? undefined : t("copyUnavailable")}
                              aria-label={
                                copiedInviteId === invite.id
                                  ? t("copied")
                                  : invite.canCopyLink
                                    ? t("copyLink")
                                    : t("copyUnavailable")
                              }
                              data-testid={`copy-invite-${invite.id}`}
                            >
                              {copiedInviteId === invite.id ? t("copied") : t("copyLink")}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => revokeInvite(invite.id)}
                              disabled={pending === invite.id}
                            >
                              {t("revoke")}
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("usersTitle")}</CardTitle>
          <CardDescription>{t("usersDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">{t("username")}</th>
                  <th className="py-2 pr-3">{t("created")}</th>
                  <th className="py-2 pr-3">{t("status")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b last:border-0" data-username={user.username}>
                    <td className="py-2 pr-3 font-medium">
                      {user.username}
                      {user.isSuperAdmin ? (
                        <Badge className="ml-2" variant="secondary">
                          {t("superAdmin")}
                        </Badge>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3">{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={user.status === "active" ? "success" : "warning"}>
                        {t(user.status)}
                      </Badge>
                    </td>
                    <td className="flex justify-end gap-2 py-2">
                      {!user.isSuperAdmin ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleUser(user)}
                            disabled={pending === user.id}
                          >
                            {user.status === "active" ? t("disableUser") : t("enableUser")}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setDeleting(user);
                              setDeleteConfirmation("");
                            }}
                          >
                            {t("deleteUser")}
                          </Button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {deleting ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>{t("deleteTitle", { username: deleting.username })}</CardTitle>
              <CardDescription>{t("deleteDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm">{t("deletePrompt")}</p>
              <Input
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                autoFocus
                data-testid="delete-confirm-input"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)}>
                  {t("cancel")}
                </Button>
                <Button
                  variant="destructive"
                  onClick={deleteUser}
                  disabled={deleteConfirmation !== deleting.username || pending === deleting.id}
                  data-testid="confirm-delete-user"
                >
                  {t("confirmDelete")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
