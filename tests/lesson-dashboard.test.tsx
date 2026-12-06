// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LessonDashboard } from "@/components/admin/lesson-dashboard";
import type { LessonDashboardSummary } from "@/server/services/results";

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}:${key}`,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

function summary(overrides: Partial<LessonDashboardSummary> = {}): LessonDashboardSummary {
  return {
    attempts: 5,
    uniqueStudents: 3,
    average: 58,
    passRate: 50,
    practiceCount: 1,
    selfAssessment: { submitted: 2, eligible: 5, participation: 40 },
    ...overrides,
  };
}

describe("admin lesson dashboard", () => {
  it("renders the headline metrics, practice count, participation, and full results link", async () => {
    render(await LessonDashboard({ lessonId: "lesson-1", summary: summary() }));

    expect(screen.getByTestId("lesson-dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("lesson-dashboard-attempts")).toHaveTextContent("5");
    expect(screen.getByTestId("lesson-dashboard-students")).toHaveTextContent("3");
    expect(screen.getByTestId("lesson-dashboard-average")).toHaveTextContent("58%");
    expect(screen.getByTestId("lesson-dashboard-pass-rate")).toHaveTextContent("50%");
    expect(screen.getByTestId("lesson-dashboard-practice")).toHaveTextContent("1");
    expect(screen.getByTestId("lesson-dashboard-participation")).toHaveTextContent("40%");
    expect(screen.queryByTestId("lesson-dashboard-empty")).not.toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/admin/lessons/lesson-1/results");
  });

  it("shows the empty state without zero-value metrics", async () => {
    render(
      await LessonDashboard({
        lessonId: "lesson-1",
        summary: summary({
          attempts: 0,
          uniqueStudents: 0,
          average: null,
          passRate: null,
          practiceCount: 0,
          selfAssessment: { submitted: 0, eligible: 0, participation: null },
        }),
      }),
    );

    expect(screen.getByTestId("lesson-dashboard-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("lesson-dashboard-attempts")).not.toBeInTheDocument();
    expect(screen.queryByTestId("lesson-dashboard-average")).not.toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/admin/lessons/lesson-1/results");
  });

  it("keeps practice activity visible separately from graded figures", async () => {
    render(
      await LessonDashboard({
        lessonId: "lesson-1",
        summary: summary({ practiceCount: 2, average: 75, passRate: 100 }),
      }),
    );

    expect(screen.getByTestId("lesson-dashboard-practice")).toHaveTextContent("2");
    expect(screen.getByTestId("lesson-dashboard-average")).toHaveTextContent("75%");
    expect(screen.getByTestId("lesson-dashboard-pass-rate")).toHaveTextContent("100%");
  });
});
