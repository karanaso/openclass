// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameArcade } from "@/components/student/game-arcade";
import { SpeedRoundGame } from "@/components/student/speed-round";
import { SurvivalGame } from "@/components/student/survival-game";
import { MemoryMatchGame } from "@/components/student/memory-match";
import en from "../messages/en.json";
import el from "../messages/el.json";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const search = vi.hoisted(() => ({ params: new URLSearchParams("tab=game") }));
const sound = vi.hoisted(() => ({
  muted: false,
  toggleMute: vi.fn(),
  startAmbience: vi.fn(),
  stopAmbience: vi.fn(),
  playTone: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: navigation.replace, refresh: navigation.refresh }),
  usePathname: () => "/en/s/token/lesson/lesson-1",
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => search.params,
}));
vi.mock("@/components/student/use-student-sound", () => ({
  useStudentSound: () => sound,
}));
vi.mock("framer-motion", () => ({
  useReducedMotion: () => true,
  motion: {
    div: ({ children, initial, animate, transition, ...props }: { children?: ReactNode; initial?: unknown; animate?: unknown; transition?: unknown } & Record<string, unknown>) => {
      void initial;
      void animate;
      void transition;
      return <div {...props}>{children}</div>;
    },
    button: ({ children, initial, animate, transition, ...props }: { children?: ReactNode; initial?: unknown; animate?: unknown; transition?: unknown } & Record<string, unknown>) => {
      void initial;
      void animate;
      void transition;
      return <button {...props}>{children}</button>;
    },
  },
}));

const fetchMock = vi.fn();

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function renderWithIntl(ui: ReactNode, locale: "en" | "el" = "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "el" ? el : en}>
      {ui}
    </NextIntlClientProvider>,
  );
}

let fullscreenElement: Element | null = null;

function enableFullscreenSupport() {
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => fullscreenElement,
  });
  Object.defineProperty(document, "exitFullscreen", {
    configurable: true,
    value: vi.fn(async () => {
      fullscreenElement = null;
      document.dispatchEvent(new Event("fullscreenchange"));
    }),
  });
  Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
    configurable: true,
    value: vi.fn(async function (this: HTMLElement) {
      fullscreenElement = this;
      document.dispatchEvent(new Event("fullscreenchange"));
    }),
  });
}

function resetFullscreenSupport() {
  fullscreenElement = null;
  delete (document as unknown as Record<string, unknown>).fullscreenEnabled;
  delete (document as unknown as Record<string, unknown>).fullscreenElement;
  delete (document as unknown as Record<string, unknown>).exitFullscreen;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).requestFullscreen;
}

const question = (id: string, prompt: string) => ({
  id,
  type: "MULTIPLE_CHOICE",
  prompt,
  options: [
    { id: "a", text: "Option A" },
    { id: "b", text: "Option B" },
  ],
});

function speedActive(overrides: Record<string, unknown> = {}) {
  return {
    kind: "SPEED_ROUND",
    status: "ACTIVE",
    attemptId: "speed-1",
    score: 0,
    maxScore: 400,
    level: 0,
    total: 2,
    remainingMs: 15_000,
    question: question("q1", "Speed question one"),
    ...overrides,
  };
}

function survivalActive(overrides: Record<string, unknown> = {}) {
  return {
    kind: "SURVIVAL",
    status: "ACTIVE",
    attemptId: "survival-1",
    score: 0,
    maxScore: 2,
    level: 0,
    total: 2,
    lives: 3,
    streak: 0,
    bestStreak: 0,
    question: question("q1", "Survival question one"),
    ...overrides,
  };
}

function memoryTiles() {
  return [
    { id: "tile-a1", text: "Prompt A", matched: false },
    { id: "tile-a2", text: "Answer A", matched: false },
    { id: "tile-b1", text: "Prompt B", matched: false },
    { id: "tile-b2", text: "Answer B", matched: false },
    { id: "tile-c1", text: "Prompt C", matched: false },
    { id: "tile-c2", text: "Answer C", matched: false },
    { id: "tile-d1", text: "Prompt D", matched: false },
    { id: "tile-d2", text: "Answer D", matched: false },
  ];
}

function memoryActive(overrides: Record<string, unknown> = {}) {
  return {
    kind: "MEMORY_MATCH",
    status: "ACTIVE",
    attemptId: "memory-1",
    pairs: 4,
    moves: 0,
    matchedCount: 0,
    elapsedMs: 0,
    tiles: memoryTiles(),
    fallback: false,
    ...overrides,
  };
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string) =>
    String(url).includes("/self-assessment")
      ? Promise.resolve(jsonResponse(200, { selfAssessment: null }))
      : Promise.resolve(jsonResponse(500, { error: { code: "unexpected" } })),
  );
  navigation.replace.mockReset();
  navigation.refresh.mockReset();
  search.params = new URLSearchParams("tab=game");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  resetFullscreenSupport();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("game arcade catalog", () => {
  it("defaults to Millionaire when questions are available and offers every mode", () => {
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    expect(screen.getByTestId("game-mode-millionaire")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("game-mode-speed")).toBeInTheDocument();
    expect(screen.getByTestId("game-mode-survival")).toBeInTheDocument();
    expect(screen.getByTestId("game-mode-memory")).toBeInTheDocument();
    expect(screen.getByTestId("game-start")).toBeInTheDocument();
  });

  it("opens Memory Match for a cards-only lesson", () => {
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions={false} hasCards />,
    );

    expect(screen.getByTestId("memory-start")).toBeInTheDocument();
    expect(screen.queryByTestId("game-mode-millionaire")).not.toBeInTheDocument();
  });

  it("switches modes and updates the URL", () => {
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    fireEvent.click(screen.getByTestId("game-mode-speed"));
    expect(screen.getByTestId("speed-start")).toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledWith(
      expect.stringContaining("mode=speed"),
      { scroll: false },
    );
  });

  it("falls back to the default mode when a direct mode is unavailable", () => {
    search.params = new URLSearchParams("tab=game&mode=memory");
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards={false} />,
    );

    expect(screen.getByTestId("game-start")).toBeInTheDocument();
    expect(screen.queryByTestId("arcade-no-cards")).not.toBeInTheDocument();
  });
});

describe("game fullscreen", () => {
  it("enters and exits fullscreen without changing the active mode", async () => {
    enableFullscreenSupport();
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    const control = screen.getByTestId("game-fullscreen");
    expect(control).toHaveTextContent("Full screen");
    expect(control).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(control);

    await waitFor(() => expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "true"));
    expect(document.fullscreenElement).toBe(screen.getByTestId("game-arcade"));
    expect(screen.getByTestId("game-fullscreen")).toHaveTextContent("Exit full screen");
    expect(screen.getByTestId("game-fullscreen")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("game-mode-millionaire")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("game-start")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("game-fullscreen"));

    await waitFor(() => expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "false"));
    expect(document.fullscreenElement).toBeNull();
    expect(screen.getByTestId("game-fullscreen")).toHaveTextContent("Full screen");
    expect(screen.getByTestId("game-mode-millionaire")).toHaveAttribute("aria-pressed", "true");
  });

  it("reflects an exit made outside the control", async () => {
    enableFullscreenSupport();
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    fireEvent.click(screen.getByTestId("game-fullscreen"));
    await waitFor(() => expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "true"));

    await act(async () => {
      fullscreenElement = null;
      document.dispatchEvent(new Event("fullscreenchange"));
    });

    expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "false");
    expect(screen.getByTestId("game-fullscreen")).toHaveTextContent("Full screen");
  });

  it("hides the control when fullscreen is unsupported", () => {
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    expect(screen.queryByTestId("game-fullscreen")).not.toBeInTheDocument();
    expect(screen.getByTestId("game-start")).toBeInTheDocument();
  });

  it("keeps the game inline when the fullscreen request is rejected", async () => {
    enableFullscreenSupport();
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: vi.fn(async () => {
        throw new Error("denied");
      }),
    });
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    fireEvent.click(screen.getByTestId("game-fullscreen"));

    await waitFor(() => expect(document.fullscreenElement).toBeNull());
    expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "false");
    expect(screen.getByTestId("game-start")).toBeInTheDocument();
  });

  it("keeps the control after switching modes", async () => {
    enableFullscreenSupport();
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="en" hasQuestions hasCards />,
    );

    fireEvent.click(screen.getByTestId("game-fullscreen"));
    await waitFor(() => expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "true"));

    fireEvent.click(screen.getByTestId("game-mode-speed"));

    expect(screen.getByTestId("speed-start")).toBeInTheDocument();
    expect(screen.getByTestId("game-fullscreen")).toBeInTheDocument();
    expect(screen.getByTestId("game-arcade")).toHaveAttribute("data-fullscreen", "true");
    expect(navigation.replace).toHaveBeenCalledWith(
      expect.stringContaining("mode=speed"),
      { scroll: false },
    );
  });

  it("labels the control in the selected locale", () => {
    enableFullscreenSupport();
    renderWithIntl(
      <GameArcade token="token" lessonId="lesson-1" locale="el" hasQuestions hasCards />,
      "el",
    );

    expect(screen.getByTestId("game-fullscreen")).toHaveTextContent("Πλήρης οθόνη");
  });
});

describe("speed round", () => {
  it("starts, answers correctly, and advances to the next question", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: speedActive() }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: {
            isCorrect: true,
            selectedOptionId: "a",
            correctOptionId: "a",
            explanation: "Because A.",
            sourcePage: 1,
            points: 150,
            speedBonus: 50,
          },
          state: speedActive({
            score: 150,
            level: 1,
            question: question("q2", "Speed question two"),
          }),
        }),
      );

    renderWithIntl(<SpeedRoundGame token="token" lessonId="lesson-1" locale="en" hasQuestions />);
    fireEvent.click(screen.getByTestId("speed-start"));
    expect(await screen.findByTestId("speed-question")).toHaveTextContent("Speed question one");
    expect(screen.getByTestId("speed-timer")).toHaveTextContent("15s");

    fireEvent.click(screen.getByTestId("speed-option-a"));
    expect(await screen.findByTestId("speed-feedback")).toHaveTextContent("+150");
    await waitFor(() => expect(screen.getByTestId("speed-question")).toHaveTextContent("Speed question two"));
    expect(screen.getByTestId("speed-score")).toHaveTextContent("150");
  });

  it("shows incorrect feedback and still advances", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: speedActive() }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: {
            isCorrect: false,
            selectedOptionId: "b",
            correctOptionId: "a",
            explanation: "Because A.",
            sourcePage: 1,
            points: 0,
            speedBonus: 0,
          },
          state: speedActive({
            level: 1,
            question: question("q2", "Speed question two"),
          }),
        }),
      );

    renderWithIntl(<SpeedRoundGame token="token" lessonId="lesson-1" locale="en" hasQuestions />);
    fireEvent.click(screen.getByTestId("speed-start"));
    await screen.findByTestId("speed-question");
    fireEvent.click(screen.getByTestId("speed-option-b"));
    expect(await screen.findByTestId("speed-feedback")).toHaveTextContent("Incorrect");
    await waitFor(() => expect(screen.getByTestId("speed-question")).toHaveTextContent("Speed question two"));
    expect(screen.getByTestId("speed-score")).toHaveTextContent("0");
  });

  it("asks the server for state when the local timer expires", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: speedActive({ remainingMs: 1 }) }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          state: {
            kind: "SPEED_ROUND",
            status: "ENDED",
            attemptId: "speed-1",
            score: 0,
            maxScore: 400,
            total: 2,
            percentage: 0,
            passed: false,
            reason: "timeout",
            review: [],
          },
        }),
      );

    renderWithIntl(<SpeedRoundGame token="token" lessonId="lesson-1" locale="en" hasQuestions />);
    fireEvent.click(screen.getByTestId("speed-start"));
    await screen.findByTestId("speed-question");
    expect(await screen.findByTestId("speed-ended", {}, { timeout: 3000 })).toBeInTheDocument();
    const stateCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/game/state"));
    expect(stateCalls).toHaveLength(1);
  });
});

describe("survival", () => {
  it("updates lives and streak and ends at zero lives", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: survivalActive({ lives: 1 }) }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: {
            isCorrect: false,
            selectedOptionId: "b",
            correctOptionId: "a",
            explanation: "Because A.",
            sourcePage: 1,
            lives: 0,
            streak: 0,
            bestStreak: 1,
          },
          state: {
            kind: "SURVIVAL",
            status: "ENDED",
            attemptId: "survival-1",
            score: 1,
            maxScore: 2,
            total: 2,
            percentage: 50,
            passed: false,
            lives: 0,
            streak: 0,
            bestStreak: 1,
            review: [],
          },
        }),
      );

    renderWithIntl(<SurvivalGame token="token" lessonId="lesson-1" locale="en" hasQuestions />);
    fireEvent.click(screen.getByTestId("survival-start"));
    expect(await screen.findByTestId("survival-lives")).toHaveTextContent("1");
    fireEvent.click(screen.getByTestId("survival-option-b"));
    expect(await screen.findByTestId("survival-feedback")).toHaveTextContent("Incorrect");
    expect(await screen.findByTestId("survival-ended")).toBeInTheDocument();
    expect(screen.getByTestId("survival-ended")).toHaveTextContent("1/2");
    expect(screen.getByTestId("survival-ended")).toHaveTextContent("Best streak");
    expect(screen.queryByTestId("survival-fifty")).not.toBeInTheDocument();
  });

  it("shows the streak after a correct answer", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: survivalActive() }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: {
            isCorrect: true,
            selectedOptionId: "a",
            correctOptionId: "a",
            explanation: "Because A.",
            sourcePage: 1,
            lives: 3,
            streak: 1,
            bestStreak: 1,
          },
          state: survivalActive({ score: 1, streak: 1, bestStreak: 1, level: 1, question: question("q2", "Survival question two") }),
        }),
      );

    renderWithIntl(<SurvivalGame token="token" lessonId="lesson-1" locale="en" hasQuestions />);
    fireEvent.click(screen.getByTestId("survival-start"));
    await screen.findByTestId("survival-question");
    fireEvent.click(screen.getByTestId("survival-option-a"));
    expect(await screen.findByTestId("survival-feedback")).toHaveTextContent("Correct");
    await waitFor(() => expect(screen.getByTestId("survival-streak")).toHaveTextContent("1"));
    expect(screen.getByTestId("survival-score")).toHaveTextContent("1");
  });
});

describe("memory match", () => {
  it("matches a pair, counts the move, and ignores matched tiles", async () => {
    const matchedTiles = memoryTiles().map((tile) =>
      tile.id === "tile-a1" || tile.id === "tile-a2" ? { ...tile, matched: true } : tile,
    );
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: memoryActive() }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: { match: true, matchedTileIds: ["tile-a1", "tile-a2"], moves: 1, completed: false },
          state: memoryActive({ moves: 1, matchedCount: 1, tiles: matchedTiles }),
        }),
      );

    renderWithIntl(<MemoryMatchGame token="token" lessonId="lesson-1" locale="en" hasCards />);
    fireEvent.click(screen.getByTestId("memory-start"));
    expect(await screen.findByTestId("memory-board")).toBeInTheDocument();
    expect(screen.getAllByTestId(/^memory-tile-/)).toHaveLength(8);
    expect(screen.getByTestId("memory-pairs")).toHaveTextContent("4");

    fireEvent.click(screen.getByTestId("memory-tile-tile-a1"));
    fireEvent.click(screen.getByTestId("memory-tile-tile-a2"));
    await waitFor(() => expect(screen.getByTestId("memory-moves")).toHaveTextContent("1"));
    expect(screen.getByTestId("memory-tile-tile-a1")).toHaveAttribute("data-state", "matched");

    fireEvent.click(screen.getByTestId("memory-tile-tile-a1"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a completed board as practice", async () => {
    const completedTiles = memoryTiles().map((tile) => ({ ...tile, matched: true }));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { state: memoryActive() }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          result: { match: true, matchedTileIds: ["tile-a1", "tile-a2"], moves: 1, completed: true },
          state: {
            kind: "MEMORY_MATCH",
            status: "COMPLETED",
            attemptId: "memory-1",
            pairs: 4,
            moves: 1,
            matchedCount: 4,
            elapsedMs: 5000,
            percentage: 100,
            passed: true,
            practice: true,
            tiles: completedTiles,
            fallback: false,
          },
        }),
      );

    renderWithIntl(<MemoryMatchGame token="token" lessonId="lesson-1" locale="en" hasCards />);
    fireEvent.click(screen.getByTestId("memory-start"));
    await screen.findByTestId("memory-board");
    fireEvent.click(screen.getByTestId("memory-tile-tile-a1"));
    fireEvent.click(screen.getByTestId("memory-tile-tile-a2"));
    expect(await screen.findByTestId("memory-ended")).toHaveTextContent("4/4");
    expect(screen.getByTestId("memory-ended")).toHaveTextContent("Practice activity");
  });

  it("shows the no-cards message when the mode is unavailable", () => {
    renderWithIntl(<MemoryMatchGame token="token" lessonId="lesson-1" locale="en" hasCards={false} />);
    expect(screen.getByText(en.student.arcade.noCards)).toBeInTheDocument();
  });
});
