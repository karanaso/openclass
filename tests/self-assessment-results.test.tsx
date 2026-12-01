// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelfAssessmentResults } from "@/components/admin/self-assessment-results";
import { SELF_ASSESSMENT_ITEMS } from "@/lib/self-assessment";
import type { SelfAssessmentStats } from "@/server/services/results";

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}:${key}`,
}));

afterEach(() => {
  cleanup();
});

function stats(overrides: Partial<SelfAssessmentStats> = {}): SelfAssessmentStats {
  return {
    eligibleAttempts: 4,
    submitted: 2,
    participation: 50,
    items: SELF_ASSESSMENT_ITEMS.map((item) => ({
      id: item.id,
      section: item.section,
      responses: 2,
      average: 4.5,
      distribution: [0, 0, 1, 0, 1] as [number, number, number, number, number],
    })),
    byActivity: [
      { key: "overall", responses: 2, average: 4.5 },
      { key: "questionnaire", responses: 1, average: 4 },
      { key: "game", responses: 1, average: 5 },
      { key: "MILLIONAIRE", responses: 1, average: 5 },
    ],
    ...overrides,
  };
}

describe("teacher self-assessment results", () => {
  it("renders participation, both statement groups, distributions, activities, and the privacy note", async () => {
    render(await SelfAssessmentResults({ stats: stats() }));

    expect(screen.getByTestId("self-assessment-results")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-submitted")).toHaveTextContent("2");
    expect(screen.getByTestId("self-assessment-eligible")).toHaveTextContent("4");
    expect(screen.getByTestId("self-assessment-rate")).toHaveTextContent("50%");
    expect(screen.getByTestId("self-assessment-section-learning")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-section-experience")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-testid^='self-assessment-stat-']")).toHaveLength(10);
    expect(screen.getByTestId("self-assessment-distribution-learningTask-1")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-distribution-learningTask-5")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-activity-overall")).toHaveTextContent("2");
    expect(screen.getByTestId("self-assessment-activity-MILLIONAIRE")).toHaveTextContent("5");
    expect(screen.getByTestId("self-assessment-privacy")).toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-empty")).not.toBeInTheDocument();
  });

  it("renders the empty state when no response exists", async () => {
    const empty = stats({
      submitted: 0,
      participation: null,
      byActivity: [],
      items: SELF_ASSESSMENT_ITEMS.map((item) => ({
        id: item.id,
        section: item.section,
        responses: 0,
        average: null,
        distribution: [0, 0, 0, 0, 0] as [number, number, number, number, number],
      })),
    });
    render(await SelfAssessmentResults({ stats: empty }));

    expect(screen.getByTestId("self-assessment-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-submitted")).not.toBeInTheDocument();
  });
});
