// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixedRubric } from "@/components/student/fixed-rubric";
import { SELF_ASSESSMENT_ITEMS } from "@/lib/self-assessment";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key.split(".").pop() ?? key,
}));

vi.mock("@/components/student/self-assessment-form", () => ({
  SelfAssessmentForm: ({ attemptId, embedded }: { attemptId: string; embedded?: boolean }) => (
    <div data-testid="self-assessment-form-mock" data-attempt-id={attemptId} data-embedded={String(embedded)} />
  ),
}));

afterEach(() => {
  cleanup();
});

function renderRubric(attemptId?: string | null) {
  return render(
    <FixedRubric token="token" lessonId="lesson-1" attemptId={attemptId} />,
  );
}

describe("fixed rubric tab", () => {
  it("shows both sections and every fixed statement when no attempt is available", () => {
    renderRubric();

    expect(screen.getByTestId("fixed-rubric")).toBeInTheDocument();
    expect(screen.getByTestId("fixed-rubric-section-learning")).toBeInTheDocument();
    expect(screen.getByTestId("fixed-rubric-section-experience")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-testid^='fixed-rubric-item-']")).toHaveLength(10);
    for (const item of SELF_ASSESSMENT_ITEMS) {
      expect(screen.getByTestId(`fixed-rubric-item-${item.id}`)).toBeInTheDocument();
    }
  });

  it("explains the scale, the self-check status, and the no-attempt prompt", () => {
    renderRubric();

    expect(screen.getByText("title")).toBeInTheDocument();
    expect(screen.getByText("intro")).toBeInTheDocument();
    expect(screen.getByText("guidance")).toBeInTheDocument();
    expect(screen.getByText("scale")).toBeInTheDocument();
    expect(screen.getByText("noAttempt")).toBeInTheDocument();
    for (const label of ["one", "two", "three", "four", "five"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("is read-only without a completed attempt", () => {
    renderRubric();

    expect(screen.queryByTestId("self-assessment-form-mock")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
  });

  it("renders the embedded self-assessment for a completed attempt", () => {
    renderRubric("attempt-1");

    expect(screen.queryByTestId("fixed-rubric-section-learning")).not.toBeInTheDocument();
    expect(screen.queryAllByTestId(/^fixed-rubric-item-/)).toHaveLength(0);
    expect(screen.getByTestId("self-assessment-form-mock")).toHaveAttribute("data-attempt-id", "attempt-1");
    expect(screen.getByTestId("self-assessment-form-mock")).toHaveAttribute("data-embedded", "true");
    expect(screen.getByText("attemptContext")).toBeInTheDocument();
    expect(screen.queryByText("noAttempt")).not.toBeInTheDocument();
  });
});
