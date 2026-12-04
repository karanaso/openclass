"use client";

import { LogIn } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readStudentIdentity, writeStudentIdentity } from "@/lib/student-identity";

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

  useEffect(() => {
    const stored = readStudentIdentity();
    if (!stored) return;
    setName(stored.name);
    setSchool(stored.school);
  }, []);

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
        const code = payload?.error?.code;
        setError(
          code === "invalid_school"
            ? t("invalidSchool")
            : code === "invalid_name"
              ? t("invalidName")
              : tc("error"),
        );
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

  return (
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
  );
}
