import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AssessmentAnswerTone = "idle" | "selected" | "correct" | "incorrect" | "muted";

export function AssessmentStage({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("assessment-stage p-3 sm:p-5 lg:p-6", className)}
      data-testid="assessment-stage"
      {...props}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function StagePanel({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("stage-panel", className)} {...props}>
      {children}
    </div>
  );
}

export function AssessmentAnswer({
  tone = "idle",
  letter,
  fillPercent,
  trailing,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: AssessmentAnswerTone;
  letter: string;
  fillPercent?: number;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn("stage-answer", tone !== "idle" && `stage-answer--${tone}`, className)}
      data-state={tone}
      {...props}
    >
      <span className="stage-answer__inner relative overflow-hidden">
        {fillPercent !== undefined ? (
          <span
            className="absolute inset-y-0 left-0 bg-primary/15"
            style={{ width: `${fillPercent}%` }}
            aria-hidden
          />
        ) : null}
        <span className="relative z-10 flex w-full items-center gap-3">
          <span className="stage-answer__badge">{letter}</span>
          <span className="min-w-0 flex-1">{children}</span>
          {trailing ? <span className="flex shrink-0 items-center gap-1.5">{trailing}</span> : null}
        </span>
      </span>
    </button>
  );
}
