// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Questionnaire } from "@/components/student/questionnaire";
import type { QuestionnaireResult, StudentQuestion } from "@/server/student/lesson-data";
import en from "../messages/en.json";

const questions: StudentQuestion[] = [
  {
    id: "q1",
    type: "MULTIPLE_CHOICE",
    prompt: "Question one",
    options: [
      { id: "a", text: "Option A" },
      { id: "b", text: "Option B" },
    ],
  },
];

const questionSet: StudentQuestion[] = [
  ...questions,
  {
    id: "q2",
    type: "MULTIPLE_CHOICE",
    prompt: "Question two",
    options: [
      { id: "a", text: "Option A" },
      { id: "b", text: "Option B" },
    ],
  },
  {
    id: "q3",
    type: "MULTIPLE_CHOICE",
    prompt: "Question three",
    options: [
      { id: "a", text: "Option A" },
      { id: "b", text: "Option B" },
    ],
  },
];

function result(classSummary: QuestionnaireResult["classSummary"]): QuestionnaireResult {
  return {
    attemptId: "attempt-1",
    score: 1,
    maxScore: 1,
    percentage: 75,
    passed: true,
    durationMs: 1000,
    completedAt: new Date().toISOString(),
    feedback: [],
    classSummary,
  };
}

function renderResult(classSummary: QuestionnaireResult["classSummary"]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ selfAssessment: null }),
    }),
  );
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Questionnaire
        token="token"
        lessonId="lesson"
        questions={questions}
        locale="en"
        initialAnswers={{}}
        existingResult={result(classSummary)}
      />
    </NextIntlClientProvider>,
  );
}

function renderQuestionnaire(items: StudentQuestion[] = questions) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({}),
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Questionnaire
        token="token"
        lessonId="lesson"
        questions={items}
        locale="en"
        initialAnswers={{}}
        existingResult={null}
      />
    </NextIntlClientProvider>,
  );
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("questionnaire class summary", () => {
  it("renders aggregate stats and highlights the current band", () => {
    renderResult({
      attempts: 4,
      average: 61,
      highest: 100,
      lowest: 20,
      distribution: [
        { band: "0-19", count: 0 },
        { band: "20-39", count: 1 },
        { band: "40-59", count: 1 },
        { band: "60-79", count: 1 },
        { band: "80-100", count: 1 },
      ],
      currentBand: "60-79",
    });

    const panel = screen.getByTestId("quiz-class-summary");
    expect(screen.getByTestId("assessment-stage")).toHaveClass("assessment-stage");
    expect(within(panel).getByText("Attempts: 4")).toBeInTheDocument();
    expect(within(panel).getByText("61%")).toBeInTheDocument();
    expect(within(panel).getByText("100%")).toBeInTheDocument();
    expect(within(panel).getByText("20%")).toBeInTheDocument();
    expect(screen.getByTestId("quiz-band-60-79")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("quiz-band-80-100")).toHaveAttribute("data-active", "false");
  });

  it("shows the not-enough-results state without a summary", () => {
    renderResult(null);
    const panel = screen.getByTestId("quiz-class-summary");
    expect(within(panel).getByText("Not enough class results yet.")).toBeInTheDocument();
  });

  it("does not celebrate when loading an already-completed result", () => {
    renderResult(null);
    expect(screen.queryByTestId("quiz-celebration")).not.toBeInTheDocument();
  });

  it("shows the completed result with a retake action and waits for submission before creating an attempt", () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ selfAssessment: null }),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Questionnaire
          token="token"
          lessonId="lesson"
          questions={questions}
          locale="en"
          initialAnswers={{}}
          existingResult={result(null)}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByTestId("quiz-result")).toBeInTheDocument();
    const retake = screen.getByRole("button", { name: "Retake quiz" });
    fireEvent.click(retake);

    expect(screen.queryByTestId("quiz-result")).not.toBeInTheDocument();
    expect(screen.getByTestId("quiz-option-a")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).endsWith("/questionnaire/submit")),
    ).toBe(false);
  });
});

describe("questionnaire selection and navigation", () => {
  it("marks a chosen answer as selected and the current item as answered", () => {
    renderQuestionnaire();

    fireEvent.click(screen.getByTestId("quiz-option-a"));

    const option = screen.getByTestId("quiz-option-a");
    expect(option).toHaveAttribute("aria-pressed", "true");
    expect(option).toHaveAttribute("data-state", "selected");
    expect(option).toHaveTextContent(en.student.selected);
    expect(screen.getByTestId("quiz-nav-1")).toHaveAttribute("data-answered", "true");
    expect(screen.getByTestId("quiz-nav-1")).toHaveAttribute("aria-current", "step");
  });

  it("distinguishes current, answered, and unanswered navigator items", () => {
    renderQuestionnaire(questionSet);

    expect(screen.getByTestId("quiz-nav-1")).toHaveAttribute("aria-current", "step");
    expect(screen.getByTestId("quiz-nav-2")).not.toHaveAttribute("aria-current");
    expect(screen.getByTestId("quiz-nav-2")).toHaveAttribute("data-answered", "false");
    expect(screen.getByTestId("quiz-nav-3")).toHaveAttribute("data-answered", "false");

    fireEvent.click(screen.getByTestId("quiz-option-a"));
    expect(screen.getByTestId("quiz-nav-1")).toHaveAttribute("data-answered", "true");
    expect(screen.getByTestId("quiz-nav-1")).toHaveClass("stage-nav-item--current");

    fireEvent.click(screen.getByTestId("quiz-nav-2"));
    expect(screen.getByTestId("quiz-nav-2")).toHaveAttribute("aria-current", "step");
    expect(screen.getByTestId("quiz-nav-1")).not.toHaveAttribute("aria-current");
    expect(screen.getByTestId("quiz-nav-1")).toHaveClass("stage-nav-item--answered");
    expect(screen.getByTestId("quiz-nav-3")).toHaveAttribute("data-answered", "false");
  });
});

describe("questionnaire celebration", () => {
  it("celebrates a fresh submission and again after a retake", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes("/self-assessment")) {
        return Promise.resolve({ ok: true, json: async () => ({ selfAssessment: null }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({ result: result(null) }) });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Questionnaire
          token="token"
          lessonId="lesson"
          questions={questions}
          locale="en"
          initialAnswers={{}}
          existingResult={null}
        />
      </NextIntlClientProvider>,
    );

    fireEvent.click(screen.getByTestId("quiz-option-a"));
    fireEvent.click(screen.getByTestId("quiz-submit"));
    await waitFor(() => expect(screen.getByTestId("quiz-celebration")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Retake quiz" }));
    await waitFor(() => expect(screen.queryByTestId("quiz-celebration")).not.toBeInTheDocument());

    fireEvent.click(screen.getByTestId("quiz-option-a"));
    fireEvent.click(screen.getByTestId("quiz-submit"));
    await waitFor(() => expect(screen.getByTestId("quiz-celebration")).toBeInTheDocument());
    const submitCalls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/questionnaire/submit"));
    expect(submitCalls).toHaveLength(2);
  });
});
