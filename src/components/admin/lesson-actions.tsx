"use client";

import { RotateCcw, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const processing = new Set(["QUEUED", "EXTRACTING", "GENERATING"]);

type DialogAction = "delete" | "retry" | "regenerate" | "cancel";
type ActionConfig = {
  title: string;
  description: string;
  confirmLabel: string;
  path: string;
  method: "POST" | "DELETE";
};

export function LessonActions({
  lessonId,
  lessonTitle,
  status,
}: {
  lessonId: string;
  lessonTitle?: string;
  status: string;
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [dialogAction, setDialogAction] = useState<DialogAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const configs: Record<DialogAction, ActionConfig> = {
    delete: {
      title: lessonTitle ? t("deleteLessonTitle", { title: lessonTitle }) : t("deleteLesson"),
      description: t("deleteLessonConfirm"),
      confirmLabel: t("deleteLesson"),
      path: "",
      method: "DELETE",
    },
    retry: {
      title: t("retryTitle"),
      description: t("retryConfirm"),
      confirmLabel: t("retryAction"),
      path: "/retry",
      method: "POST",
    },
    regenerate: {
      title: t("regenerateTitle"),
      description: t("regenerateConfirm"),
      confirmLabel: t("regenerateAction"),
      path: "/retry",
      method: "POST",
    },
    cancel: {
      title: t("cancelLessonTitle"),
      description: t("cancelLessonConfirm"),
      confirmLabel: t("cancelLessonAction"),
      path: "/cancel",
      method: "POST",
    },
  };
  const active = dialogAction ? configs[dialogAction] : null;

  function openDialog(action: DialogAction) {
    setError(null);
    setDialogAction(action);
  }

  async function confirmAction() {
    if (!active) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/lessons/${lessonId}${active.path}`, {
        method: active.method,
        headers: { "content-type": "application/json" },
        body: active.method === "DELETE" ? JSON.stringify({ confirm: true }) : undefined,
      });
      if (!response.ok) {
        setError(tc("error"));
        return;
      }
      setDialogAction(null);
      router.refresh();
    } catch {
      setError(tc("error"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {status === "FAILED" || status === "CANCELLED" ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => openDialog("retry")}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t("retry")}
        </Button>
      ) : null}
      {status === "READY" ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => openDialog("regenerate")}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t("regenerate")}
        </Button>
      ) : null}
      {processing.has(status) ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => openDialog("cancel")}>
          <X className="h-4 w-4" aria-hidden />
          {t("cancelLesson")}
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => openDialog("delete")}
        aria-label={tc("delete")}
        data-testid="delete-lesson"
      >
        <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
      </Button>

      <ConfirmDialog
        open={active !== null}
        title={active?.title ?? ""}
        description={active?.description ?? ""}
        confirmLabel={active?.confirmLabel ?? ""}
        cancelLabel={tc("cancel")}
        pending={pending}
        error={error}
        onConfirm={confirmAction}
        onCancel={() => {
          if (pending) return;
          setDialogAction(null);
          setError(null);
        }}
        testId="lesson-action-dialog"
      />
    </div>
  );
}
