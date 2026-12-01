// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AssessmentAnswer, AssessmentStage, StagePanel } from "@/components/student/assessment-stage";

afterEach(() => {
  cleanup();
});

describe("assessment presentation primitives", () => {
  it("renders a stage with a translucent panel and accessible content", () => {
    render(
      <AssessmentStage>
        <StagePanel data-testid="panel">Question content</StagePanel>
      </AssessmentStage>,
    );

    const stage = screen.getByTestId("assessment-stage");
    expect(stage).toHaveClass("assessment-stage");
    expect(screen.getByTestId("panel")).toHaveClass("stage-panel");
    expect(screen.getByTestId("panel")).toHaveTextContent("Question content");
  });

  it("renders answer-tile tones with a visible letter badge and state hook", () => {
    render(
      <div>
        <AssessmentAnswer letter="A" tone="selected" data-testid="selected">
          Selected option
        </AssessmentAnswer>
        <AssessmentAnswer letter="B" tone="correct" data-testid="correct">
          Correct option
        </AssessmentAnswer>
        <AssessmentAnswer letter="C" tone="incorrect" data-testid="incorrect">
          Incorrect option
        </AssessmentAnswer>
        <AssessmentAnswer letter="D" tone="muted" data-testid="muted">
          Muted option
        </AssessmentAnswer>
      </div>,
    );

    expect(screen.getByTestId("selected")).toHaveClass("stage-answer", "stage-answer--selected");
    expect(screen.getByTestId("selected")).toHaveAttribute("data-state", "selected");
    expect(screen.getByTestId("correct")).toHaveClass("stage-answer--correct");
    expect(screen.getByTestId("incorrect")).toHaveClass("stage-answer--incorrect");
    expect(screen.getByTestId("muted")).toHaveClass("stage-answer--muted");
    expect(screen.getByTestId("selected")).toHaveTextContent("A");
    expect(screen.getByTestId("selected")).toHaveTextContent("Selected option");
  });

  it("renders an audience fill behind the answer content", () => {
    render(
      <AssessmentAnswer letter="A" fillPercent={72} data-testid="filled">
        Option
      </AssessmentAnswer>,
    );

    const fill = screen.getByTestId("filled").querySelector("[style]");
    expect(fill).toHaveStyle({ width: "72%" });
  });
});
