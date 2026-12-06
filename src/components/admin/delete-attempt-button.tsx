"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DeleteAttemptButton({
  attemptId,
  studentName,
}: {
  attemptId: string;
  studentName: string;
}) {
  const t = useTranslations("results");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/attempts/${attemptId}`, { method: "DELETE" });
      if (!response.ok) {
        setError(tc("error"));
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError(tc("error"));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        disabled={pending}
        aria-label={t("deleteAttempt")}
        data-testid={`delete-attempt-${attemptId}`}
      >
        <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
      </Button>

      <ConfirmDialog
        open={open}
        title={t("deleteAttempt")}
        description={t("deleteAttemptConfirm", { student: studentName })}
        confirmLabel={t("deleteAttempt")}
        cancelLabel={tc("cancel")}
        pending={pending}
        error={error}
        onConfirm={remove}
        onCancel={() => {
          if (pending) return;
          setOpen(false);
          setError(null);
        }}
        testId="delete-attempt-dialog"
      />
    </>
  );
}
