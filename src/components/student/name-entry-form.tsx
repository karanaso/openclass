"use client";

import { LogIn, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readStudentIdentity, writeStudentIdentity } from "@/lib/student-identity";

type AccountMode = "create" | "login";

type IssuedCodes = { studentId: string; pin: string; name: string; school: string };

export function NameEntryForm({
  token,
  defaultName = "",
  defaultSchool = "",
}: {
  token: string;
  defaultName?: string;
  defaultSchool?: string;
}) {
  const t = useTranslations("student");
  const tc = useTranslations("common");
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [school, setSchool] = useState(defaultSchool);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<AccountMode | null>(null);
  const [loginId, setLoginId] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [issued, setIssued] = useState<IssuedCodes | null>(null);

  useEffect(() => {
    const stored = readStudentIdentity();
    if (!stored) return;
    setName(stored.name);
    setSchool(stored.school);
    if (stored.studentId) setLoginId(stored.studentId);
  }, []);

  function errorFor(code: string | undefined, fallback: string): string {
    switch (code) {
      case "invalid_school":
        return t("invalidSchool");
      case "invalid_name":
        return t("invalidName");
      case "invalid_credentials":
        return t("invalidCredentials");
      case "rate_limited":
        return t("tooManyAttempts");
      default:
        return fallback;
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/session`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, school }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
        setError(errorFor(payload?.error?.code, tc("error")));
        return;
      }
      const payload = (await response.json().catch(() => null)) as { name?: unknown; school?: unknown } | null;
      writeStudentIdentity({
        name: typeof payload?.name === "string" ? payload.name : name,
        school: typeof payload?.school === "string" ? payload.school : school,
      });
      router.refresh();
    } catch {
      setError(tc("error"));
    } finally {
      setPending(false);
    }
  }

  async function createAccount() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/account/create`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, school }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { studentId?: string; pin?: string; name?: string; school?: string; error?: { code?: string } }
        | null;
      if (!response.ok || !payload?.studentId || !payload.pin) {
        setError(errorFor(payload?.error?.code, t("createAccountFailed")));
        return;
      }
      const created: IssuedCodes = {
        studentId: payload.studentId,
        pin: payload.pin,
        name: payload.name ?? name,
        school: payload.school ?? school,
      };
      writeStudentIdentity({ name: created.name, school: created.school, studentId: created.studentId });
      setIssued(created);
    } catch {
      setError(t("createAccountFailed"));
    } finally {
      setPending(false);
    }
  }

  async function loginAccount(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/s/${encodeURIComponent(token)}/account/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentId: loginId, pin: loginPin }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { studentId?: string; name?: string; school?: string; error?: { code?: string } }
        | null;
      if (!response.ok || !payload?.studentId) {
        setError(errorFor(payload?.error?.code, t("loginFailed")));
        return;
      }
      writeStudentIdentity({
        name: payload.name ?? name,
        school: payload.school ?? school,
        studentId: payload.studentId,
      });
      router.refresh();
    } catch {
      setError(t("loginFailed"));
    } finally {
      setPending(false);
    }
  }

  if (issued) {
    return (
      <div className="space-y-4" data-testid="student-account-issued">
        <div>
          <h3 className="text-lg font-semibold">{t("accountCreatedTitle")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("accountCreatedHint")}</p>
        </div>
        <div className="rounded-xl border bg-secondary/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("studentIdLabel")}</p>
          <p className="text-2xl font-black tracking-wider" data-testid="student-account-id">
            {issued.studentId}
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("pinLabel")}</p>
          <p className="text-2xl font-black tracking-wider" data-testid="student-account-pin">
            {issued.pin}
          </p>
        </div>
        <p className="text-sm">
          {issued.school} · {issued.name}
        </p>
        <Button
          type="button"
          className="w-full"
          size="lg"
          onClick={() => router.refresh()}
          data-testid="student-account-continue"
        >
          {t("continueToLesson")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-4">
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div className="space-y-2">
          <Label htmlFor="student-school">{t("schoolLabel")}</Label>
          <Input
            id="student-school"
            data-testid="student-school"
            value={school}
            onChange={(event) => setSchool(event.target.value)}
            placeholder={t("schoolPlaceholder")}
            maxLength={120}
            autoFocus
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="student-name">{t("nameLabel")}</Label>
          <Input
            id="student-name"
            data-testid="student-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("namePlaceholder")}
            maxLength={80}
            required
          />
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={pending} data-testid="student-start">
          <LogIn className="h-4 w-4" aria-hidden />
          {t("enter")}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t("accountOr")}
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant={mode === "create" ? "default" : "outline"}
          disabled={pending}
          onClick={() => {
            setError(null);
            setMode(mode === "create" ? null : "create");
          }}
          data-testid="student-account-create"
        >
          <UserPlus className="h-4 w-4" aria-hidden />
          {t("createAccount")}
        </Button>
        <Button
          type="button"
          variant={mode === "login" ? "default" : "outline"}
          disabled={pending}
          onClick={() => {
            setError(null);
            setMode(mode === "login" ? null : "login");
          }}
          data-testid="student-account-login"
        >
          <LogIn className="h-4 w-4" aria-hidden />
          {t("loginAccount")}
        </Button>
      </div>

      {mode === "create" ? (
        <div className="space-y-3 rounded-xl border bg-card p-4" data-testid="student-account-create-panel">
          <div>
            <h3 className="font-semibold">{t("accountCreateTitle")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("accountCreateHint")}</p>
          </div>
          <Button
            type="button"
            className="w-full"
            disabled={pending}
            onClick={createAccount}
            data-testid="student-account-create-submit"
          >
            {pending ? t("creatingAccount") : t("accountCreateSubmit")}
          </Button>
        </div>
      ) : null}

      {mode === "login" ? (
        <form onSubmit={loginAccount} className="space-y-3 rounded-xl border bg-card p-4" data-testid="student-login-panel">
          <div>
            <h3 className="font-semibold">{t("accountLoginTitle")}</h3>
          </div>
          <div className="space-y-2">
            <Label htmlFor="student-login-id">{t("studentIdLabel")}</Label>
            <Input
              id="student-login-id"
              data-testid="student-login-id"
              value={loginId}
              onChange={(event) => setLoginId(event.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder={t("studentIdPlaceholder")}
              inputMode="numeric"
              autoComplete="username"
              maxLength={8}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="student-login-pin">{t("pinLabel")}</Label>
            <Input
              id="student-login-pin"
              data-testid="student-login-pin"
              value={loginPin}
              onChange={(event) => setLoginPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder={t("pinPlaceholder")}
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={6}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending} data-testid="student-login-submit">
            {pending ? t("loggingIn") : t("accountLoginSubmit")}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
