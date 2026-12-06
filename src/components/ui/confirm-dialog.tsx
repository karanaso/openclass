"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

type ConfirmationInput = {
  label: string;
  value: string;
  placeholder?: string;
  inputTestId?: string;
};

type ConfirmDialogProps = {
  open: boolean;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  pendingLabel?: string;
  pending?: boolean;
  error?: string | null;
  confirmation?: ConfirmationInput;
  onConfirm: () => void;
  onCancel: () => void;
  testId?: string;
  confirmTestId?: string;
  cancelTestId?: string;
};

const focusableSelector = [
  "button:not([disabled])",
  "[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  pendingLabel,
  pending = false,
  error,
  confirmation,
  onConfirm,
  onCancel,
  testId = "confirm-dialog",
  confirmTestId,
  cancelTestId,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const overlayRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [typedValue, setTypedValue] = useState("");

  const typedValueMatches = !confirmation || typedValue.trim() === confirmation.value;

  const dismiss = useCallback(() => {
    if (!pending) onCancel();
  }, [onCancel, pending]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTypedValue("");

    const target = confirmation ? inputRef.current : cancelRef.current;
    target?.focus();

    return () => {
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      previous?.focus();
    };
    // Focus only needs to move when the dialog opens or its typed target changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, confirmation?.value]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
        return;
      }
      if (event.key !== "Tab") return;

      const container = containerRef.current;
      if (!container) return;
      const focusable = Array.from(container.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dismiss, open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      data-testid={`${testId}-overlay`}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 px-4 py-8"
      onMouseDown={(event) => {
        if (event.target === overlayRef.current) dismiss();
      }}
    >
      <div
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-testid={testId}
        className={cn("w-full max-w-md rounded-2xl border bg-card p-6 text-card-foreground shadow-lg")}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight" data-testid={`${testId}-title`}>
              {title}
            </h2>
            <div id={descriptionId} className="text-sm text-muted-foreground" data-testid={`${testId}-description`}>
              {description}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            aria-label={cancelLabel}
            onClick={dismiss}
            disabled={pending}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        {confirmation ? (
          <div className="mt-4 space-y-2">
            <Label htmlFor={`${titleId}-confirmation`}>{confirmation.label}</Label>
            <Input
              ref={inputRef}
              id={`${titleId}-confirmation`}
              value={typedValue}
              placeholder={confirmation.placeholder}
              autoComplete="off"
              data-testid={confirmation.inputTestId ?? `${testId}-input`}
              onChange={(event) => setTypedValue(event.target.value)}
              disabled={pending}
            />
          </div>
        ) : null}

        {error ? (
          <div className="mt-4">
            <Alert variant="error">{error}</Alert>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <Button
            ref={cancelRef}
            variant="outline"
            onClick={dismiss}
            disabled={pending}
            data-testid={cancelTestId ?? `${testId}-cancel`}
          >
            {cancelLabel}
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={pending || !typedValueMatches}
            data-testid={confirmTestId ?? `${testId}-confirm`}
          >
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
