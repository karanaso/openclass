"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ inviteToken }: { inviteToken?: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, confirmPassword, inviteToken }),
      });
      if (response.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as
        | { error?: { code?: string } }
        | null;
      if (response.status === 429) {
        setError(t("rateLimited"));
      } else if (body?.error?.code === "registration_disabled") {
        setError(t("registrationDisabled"));
      } else if (body?.error?.code === "account_disabled") {
        setError(t("accountDisabled"));
      } else if (body?.error?.code === "invalid_invite") {
        setError(t("invalidInvite"));
      } else {
        setError(t("invalid"));
      }
    } catch {
      setError(t("invalid"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error ? <Alert variant="error">{error}</Alert> : null}
      {inviteToken ? <Alert variant="info">{t("inviteNotice")}</Alert> : null}
      <div className="space-y-2">
        <Label htmlFor="username">{t("usernameLabel")}</Label>
        <Input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoFocus
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9_-]+"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">{t("passwordLabel")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">{t("confirmPasswordLabel")}</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("registerHint")}</p>
      <Button type="submit" data-testid="login-submit" className="w-full" size="lg" disabled={pending || !hydrated}>
        {pending ? "…" : t("submit")}
      </Button>
    </form>
  );
}
