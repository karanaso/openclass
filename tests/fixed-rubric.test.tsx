// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixedRubric } from "@/components/student/fixed-rubric";
import { SELF_ASSESSMENT_ITEMS } from "@/lib/self-assessment";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key.split(".").pop() ?? key,
}));

afterEach(() => {
  cleanup();
});

describe("fixed rubric tab", () => {
  it("shows both sections and every fixed statement", () => {
    render(<FixedRubric />);

    expect(screen.getByTestId("fixed-rubric")).toBeInTheDocument();
    expect(screen.getByTestId("fixed-rubric-section-learning")).toBeInTheDocument();
    expect(screen.getByTestId("fixed-rubric-section-experience")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-testid^='fixed-rubric-item-']")).toHaveLength(10);
    for (const item of SELF_ASSESSMENT_ITEMS) {
      expect(screen.getByTestId(`fixed-rubric-item-${item.id}`)).toBeInTheDocument();
    }
  });

  it("explains the scale, the self-check status, and the post-activity rating flow", () => {
    render(<FixedRubric />);

    expect(screen.getByText("title")).toBeInTheDocument();
    expect(screen.getByText("intro")).toBeInTheDocument();
    expect(screen.getByText("guidance")).toBeInTheDocument();
    expect(screen.getByText("scale")).toBeInTheDocument();
    expect(screen.getByText("afterActivity")).toBeInTheDocument();
    for (const label of ["one", "two", "three", "four", "five"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("is read-only and offers no editing or generation controls", () => {
    render(<FixedRubric />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(screen.queryByText(/save/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/add criterion/i)).not.toBeInTheDocument();
  });
});
