// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelfAssessmentForm } from "@/components/student/self-assessment-form";
import {
  SELF_ASSESSMENT_ITEMS,
  type SelfAssessmentRatings,
} from "@/lib/self-assessment";

const intl = vi.hoisted(() => ({ locale: "en" }));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key.split(".").pop() ?? key,
  useLocale: () => intl.locale,
}));

function ratings(overrides: Partial<SelfAssessmentRatings> = {}): SelfAssessmentRatings {
  return {
    learningTask: 4,
    learningContent: 3,
    learningFocus: 5,
    learningPerseverance: 2,
    learningExplain: 4,
    experienceInstructions: 5,
    experienceDifficulty: 3,
    experienceLearning: 4,
    experienceEnjoyment: 5,
    experienceAgain: 4,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function renderForm() {
  return render(<SelfAssessmentForm token="token" lessonId="lesson-1" attemptId="attempt-1" />);
}

function renderEmbeddedForm() {
  return render(<SelfAssessmentForm token="token" lessonId="lesson-1" attemptId="attempt-1" embedded />);
}

async function fillAllRatings(value = 4) {
  for (const item of SELF_ASSESSMENT_ITEMS) {
    fireEvent.click(screen.getByTestId(`self-assessment-rating-${item.id}-${value}`));
  }
}

async function fillRatings(values: SelfAssessmentRatings) {
  for (const item of SELF_ASSESSMENT_ITEMS) {
    fireEvent.click(screen.getByTestId(`self-assessment-rating-${item.id}-${values[item.id]}`));
  }
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  intl.locale = "en";
});

describe("self-assessment form", () => {
  it("shows ten statements with five rating controls each and keeps submit disabled until complete", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ selfAssessment: null })));
    renderForm();

    await screen.findByTestId("self-assessment-form");
    expect(document.querySelectorAll("[data-testid^='self-assessment-item-']")).toHaveLength(10);
    expect(document.querySelectorAll("[data-testid^='self-assessment-rating-']")).toHaveLength(50);
    expect(screen.getByTestId("self-assessment-submit")).toBeDisabled();

    await fillAllRatings();
    expect(screen.getByTestId("self-assessment-submit")).toBeEnabled();
  });

  it("renders in embedded mode without its own title, optional badge, or skip action and still submits", async () => {
    const stored = ratings();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(
          jsonResponse({
            selfAssessment: { ratings: stored, locale: "en", submittedAt: "2026-12-01T10:00:00.000Z" },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ selfAssessment: null }));
    });
    vi.stubGlobal("fetch", fetchMock);
    renderEmbeddedForm();

    await screen.findByTestId("self-assessment-form");
    expect(screen.queryByText("title")).not.toBeInTheDocument();
    expect(screen.queryByText("optional")).not.toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-skip")).not.toBeInTheDocument();
    expect(document.querySelectorAll("[data-testid^='self-assessment-rating-']")).toHaveLength(50);

    await fillRatings(stored);
    fireEvent.click(screen.getByTestId("self-assessment-submit"));

    expect(await screen.findByTestId("self-assessment-confirmation")).toBeInTheDocument();
  });

  it("submits all ratings and shows the stored confirmation", async () => {    const stored = ratings();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(
          jsonResponse({
            selfAssessment: { ratings: stored, locale: "en", submittedAt: "2026-12-01T10:00:00.000Z" },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ selfAssessment: null }));
    });
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await screen.findByTestId("self-assessment-form");
    await fillRatings(stored);
    fireEvent.click(screen.getByTestId("self-assessment-submit"));

    expect(await screen.findByTestId("self-assessment-confirmation")).toBeInTheDocument();
    expect(screen.getByText("thanks")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-stored-learningTask")).toBeInTheDocument();
    const post = fetchMock.mock.calls.find((call) => call[1]?.method === "POST");
    expect(post).toBeDefined();
    const body = JSON.parse(String(post?.[1]?.body));
    expect(body).toMatchObject({ attemptId: "attempt-1", locale: "en", ratings: stored });
  });

  it("shows a stored response read-only and does not offer a second submission", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          selfAssessment: {
            ratings: ratings(),
            locale: "el",
            submittedAt: "2026-12-01T10:00:00.000Z",
          },
        }),
      ),
    );
    renderForm();

    expect(await screen.findByTestId("self-assessment-confirmation")).toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-form")).not.toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-submit")).not.toBeInTheDocument();
  });

  it("allows skipping without submitting and without losing the result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ selfAssessment: null })));
    renderForm();

    await screen.findByTestId("self-assessment-form");
    fireEvent.click(screen.getByTestId("self-assessment-skip"));
    expect(screen.queryByTestId("self-assessment-form")).not.toBeInTheDocument();
    expect(screen.queryByTestId("self-assessment-confirmation")).not.toBeInTheDocument();
  });

  it("keeps the form usable when the lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderForm();

    await screen.findByTestId("self-assessment-form");
    expect(screen.getByText("lookupFailed")).toBeInTheDocument();
    await fillAllRatings();
    expect(screen.getByTestId("self-assessment-submit")).toBeEnabled();
  });

  it("keeps the form and ratings when submission fails", async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") return Promise.resolve(jsonResponse({}, 500));
      return Promise.resolve(jsonResponse({ selfAssessment: null }));
    });
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await screen.findByTestId("self-assessment-form");
    await fillAllRatings();
    fireEvent.click(screen.getByTestId("self-assessment-submit"));

    expect(await screen.findByText("failed")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-form")).toBeInTheDocument();
    expect(screen.getByTestId("self-assessment-rating-learningTask-4")).toHaveAttribute("aria-checked", "true");
  });

  it("preserves ratings when the locale changes and submits the new locale", async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Promise.resolve(
          jsonResponse({
            selfAssessment: {
              ratings: ratings({ learningTask: 5 }),
              locale: "el",
              submittedAt: "2026-12-01T10:00:00.000Z",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ selfAssessment: null }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const { rerender } = renderForm();

    await screen.findByTestId("self-assessment-form");
    fireEvent.click(screen.getByTestId("self-assessment-rating-learningTask-5"));
    expect(screen.getByTestId("self-assessment-rating-learningTask-5")).toHaveAttribute("aria-checked", "true");

    intl.locale = "el";
    rerender(<SelfAssessmentForm token="token" lessonId="lesson-1" attemptId="attempt-1" />);
    expect(screen.getByTestId("self-assessment-rating-learningTask-5")).toHaveAttribute("aria-checked", "true");

    await fillAllRatings();
    fireEvent.click(screen.getByTestId("self-assessment-submit"));
    await screen.findByTestId("self-assessment-confirmation");
    const post = fetchMock.mock.calls.find((call) => call[1]?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body)).locale).toBe("el");
  });
});
