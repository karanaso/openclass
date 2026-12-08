// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonTabs } from "@/components/student/lesson-tabs";
import type { StudentLessonData } from "@/server/student/lesson-data";

const { replace, state } = vi.hoisted(() => ({
  replace: vi.fn(),
  state: { params: new URLSearchParams() },
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key.split(".").pop() ?? key,
  useLocale: () => "en",
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => state.params,
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  usePathname: () => "/en/s/token/lesson/lesson-1",
}));

vi.mock("@/components/student/pdf-viewer", () => ({
  PdfViewer: ({ url }: { url: string }) => <div data-testid="pdf-viewer-mock">{url}</div>,
}));

vi.mock("@/components/student/card-deck", () => ({
  CardDeck: () => <div data-testid="card-deck-mock" />,
}));

vi.mock("@/components/student/lesson-resources", () => ({
  LessonResources: () => <div data-testid="lesson-resources-mock" />,
}));

vi.mock("@/components/student/millionaire-game", () => ({
  MillionaireGame: () => <div data-testid="game-mock" />,
}));

vi.mock("@/components/student/questionnaire", () => ({
  Questionnaire: () => <div data-testid="quiz-mock" />,
}));

vi.mock("@/components/student/fixed-rubric", () => ({
  FixedRubric: () => <div data-testid="fixed-rubric-mock" />,
}));

vi.mock("@/components/student/lesson-summary", () => ({
  LessonSummary: ({ text }: { text: string }) => <div data-testid="lesson-summary-mock">{text}</div>,
}));

function data(
  sourceDocument: StudentLessonData["sourceDocument"],
  resources: StudentLessonData["resources"] = [],
  summary: StudentLessonData["summary"] = null,
): StudentLessonData {
  return {
    lesson: {
      id: "lesson-1",
      title: "Photosynthesis",
      classId: "class-1",
      className: "Biology",
      status: "READY",
      sourceLocale: "el",
      passThreshold: 60,
    },
    summary,
    cards: [{ id: "card-1", prompt: "Question", answer: "Answer" }],
    questionnaire: [],
    game: [],
    resources,
    sourceDocument,
    existingResult: null,
    draftAnswers: {},
    deckViewed: false,
    fallbackUsed: false,
    contentLocale: "en",
    primaryLocale: "el",
  };
}

const resources: StudentLessonData["resources"] = [
  {
    id: "resource-1",
    kind: "LINK",
    title: "Study guide",
    description: "Extra reading",
    url: "https://example.com/guide",
    youtubeId: null,
    sourcePage: 1,
  },
];

beforeEach(() => {
  replace.mockReset();
  state.params = new URLSearchParams();
});

afterEach(() => {
  cleanup();
});

describe("lesson tabs", () => {
  it("renders the Summary tab first and selects it by default when a summary exists", () => {
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data(
          { url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" },
          [],
          { text: "Lesson overview" },
        )}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("data-testid"))).toEqual([
      "tab-summary",
      "tab-pdf",
      "tab-cards",
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("lesson-summary-mock")).toHaveTextContent("Lesson overview");
  });

  it("respects an explicit Summary deep link", () => {
    state.params = new URLSearchParams("tab=summary");
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data(null, [], { text: "Lesson overview" })}
      />,
    );

    expect(screen.getByTestId("tab-summary")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("lesson-summary-mock")).toHaveTextContent("Lesson overview");
  });

  it("falls back to the PDF tab when the summary disappears after a refresh", () => {
    const withSummary = data(
      { url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" },
      [],
      { text: "Lesson overview" },
    );
    const { rerender } = render(
      <LessonTabs token="token" studentName="Maria" data={withSummary} />,
    );

    expect(screen.getByTestId("tab-summary")).toHaveAttribute("aria-selected", "true");

    rerender(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={{ ...withSummary, summary: null }}
      />,
    );

    expect(screen.queryByTestId("tab-summary")).not.toBeInTheDocument();
    expect(screen.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("pdf-viewer-mock")).toBeInTheDocument();
  });

  it("renders the PDF tab first and selects it by default", () => {
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data({ url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" })}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("data-testid"))).toEqual(["tab-pdf", "tab-cards"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("pdf-viewer-mock")).toHaveTextContent(
      "/api/s/token/lessons/lesson-1/source",
    );

    fireEvent.click(screen.getByTestId("tab-cards"));
    expect(screen.getByTestId("tab-cards")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("card-deck-mock")).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(expect.stringContaining("tab=cards"), { scroll: false });
  });

  it("respects an explicit tab deep link over the PDF default", () => {
    state.params = new URLSearchParams("tab=cards");
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data({ url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" })}
      />,
    );

    expect(screen.getByTestId("tab-cards")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("tab-pdf")).toHaveAttribute("aria-selected", "false");
    expect(screen.getByTestId("card-deck-mock")).toBeInTheDocument();
  });

  it("hides the PDF tab and opens Cards when no source document is available", () => {
    render(<LessonTabs token="token" studentName="Maria" data={data(null)} />);

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("data-testid"))).toEqual(["tab-cards"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByTestId("tab-pdf")).not.toBeInTheDocument();
    expect(screen.getByTestId("card-deck-mock")).toBeInTheDocument();
    expect(screen.queryByTestId("pdf-viewer-mock")).not.toBeInTheDocument();
  });

  it("places Resources after Cards and opens it on click", () => {
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data({ url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" }, resources)}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("data-testid"))).toEqual([
      "tab-pdf",
      "tab-cards",
      "tab-resources",
    ]);

    fireEvent.click(screen.getByTestId("tab-resources"));
    expect(screen.getByTestId("tab-resources")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("lesson-resources-mock")).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(expect.stringContaining("tab=resources"), { scroll: false });
  });

  it("respects a deep link to the Resources tab", () => {
    state.params = new URLSearchParams("tab=resources");
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={data({ url: "/api/s/token/lessons/lesson-1/source", filename: "lesson.pdf" }, resources)}
      />,
    );

    expect(screen.getByTestId("tab-resources")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("lesson-resources-mock")).toBeInTheDocument();
  });

  it("places the Rubric tab after Quiz and opens it directly", () => {
    const question: StudentLessonData["questionnaire"][number] = {
      id: "q1",
      type: "TRUE_FALSE",
      prompt: "Question one",
      options: [],
    };
    state.params = new URLSearchParams("tab=rubric");
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        data={{ ...data(null), questionnaire: [question] }}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("data-testid"))).toEqual(["tab-cards", "tab-quiz", "tab-rubric"]);
    expect(screen.getByTestId("tab-rubric")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("fixed-rubric-mock")).toBeInTheDocument();
  });

  it("hides the Rubric tab when there is no assessable activity", () => {
    render(<LessonTabs token="token" studentName="Maria" data={data(null)} />);
    expect(screen.queryByTestId("tab-rubric")).not.toBeInTheDocument();
  });

  it("offers the Rubric tab for a game-only lesson", () => {
    const gameQuestion: StudentLessonData["game"][number] = {
      id: "q1",
      type: "MULTIPLE_CHOICE",
      prompt: "Question one",
      options: [],
    };
    render(
      <LessonTabs token="token" studentName="Maria" data={{ ...data(null), game: [gameQuestion] }} />,
    );
    expect(screen.getByTestId("tab-rubric")).toBeInTheDocument();
  });

  it("offers the Rubric tab for a quiz-only lesson without stored rubric data", () => {
    const question: StudentLessonData["questionnaire"][number] = {
      id: "q1",
      type: "TRUE_FALSE",
      prompt: "Question one",
      options: [],
    };
    render(
      <LessonTabs token="token" studentName="Maria" data={{ ...data(null), questionnaire: [question] }} />,
    );
    expect(screen.getByTestId("tab-rubric")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("tab-rubric"));
    expect(screen.getByTestId("fixed-rubric-mock")).toBeInTheDocument();
  });

  it("falls back to the first available tab when the game disappears after a refresh", () => {
    state.params = new URLSearchParams("tab=game");
    const gameQuestion: StudentLessonData["game"][number] = {
      id: "q1",
      type: "MULTIPLE_CHOICE",
      prompt: "Question one",
      options: [],
    };
    const withGame: StudentLessonData = { ...data(null), game: [gameQuestion] };
    const { rerender } = render(
      <LessonTabs token="token" studentName="Maria" data={withGame} />,
    );

    expect(screen.getByTestId("tab-game")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("game-mock")).toBeInTheDocument();

    rerender(<LessonTabs token="token" studentName="Maria" data={{ ...withGame, game: [] }} />);

    expect(screen.queryByTestId("tab-game")).not.toBeInTheDocument();
    expect(screen.getByTestId("tab-cards")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("card-deck-mock")).toBeInTheDocument();
    expect(screen.queryByTestId("game-mock")).not.toBeInTheDocument();
  });
});

describe("lesson identity header", () => {
  it("shows the Student ID and sign-out label for an account student", () => {
    render(
      <LessonTabs
        token="token"
        studentName="Maria"
        studentSchool="School"
        studentId="12345678"
        data={data(null)}
      />,
    );

    expect(screen.getByTestId("student-header-id")).toBeInTheDocument();
    expect(screen.getByTestId("student-header-id")).toHaveTextContent("studentIdShort");
    expect(screen.getByTestId("change-name")).toHaveTextContent("signOutAccount");
  });

  it("omits the Student ID and keeps the change-name label for a guest", () => {
    render(<LessonTabs token="token" studentName="Maria" studentSchool="School" data={data(null)} />);

    expect(screen.queryByTestId("student-header-id")).not.toBeInTheDocument();
    expect(screen.getByTestId("change-name")).toHaveTextContent("changeName");
  });
});
