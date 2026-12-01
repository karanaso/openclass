export type ArcadeQuestion = {
  id: string;
  type: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
};

export type ArcadeReviewItem = {
  questionId: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  answered?: boolean;
  explanation: string;
  sourcePage: number;
};

export type ExpiredState = { status: "EXPIRED"; attemptId: string };

export type SpeedState =
  | {
      kind: "SPEED_ROUND";
      status: "ACTIVE";
      attemptId: string;
      score: number;
      maxScore: number;
      level: number;
      total: number;
      remainingMs: number;
      question: ArcadeQuestion | null;
    }
  | {
      kind: "SPEED_ROUND";
      status: "COMPLETED";
      attemptId: string;
      score: number;
      maxScore: number;
      total: number;
      percentage: number;
      passed: boolean;
      reason?: "completed" | "timeout";
      review: ArcadeReviewItem[];
    }
  | {
      kind: "SPEED_ROUND";
      status: "ENDED";
      attemptId: string;
      score: number;
      maxScore: number;
      total: number;
      percentage: number;
      passed: boolean;
      reason?: "completed" | "timeout";
      review: ArcadeReviewItem[];
    }
  | ExpiredState;

export type SurvivalState =
  | {
      kind: "SURVIVAL";
      status: "ACTIVE";
      attemptId: string;
      score: number;
      maxScore: number;
      level: number;
      total: number;
      lives: number;
      streak: number;
      bestStreak: number;
      question: ArcadeQuestion | null;
    }
  | {
      kind: "SURVIVAL";
      status: "COMPLETED";
      attemptId: string;
      score: number;
      maxScore: number;
      total: number;
      percentage: number;
      passed: boolean;
      lives: number;
      streak: number;
      bestStreak: number;
      review: ArcadeReviewItem[];
    }
  | {
      kind: "SURVIVAL";
      status: "ENDED";
      attemptId: string;
      score: number;
      maxScore: number;
      total: number;
      percentage: number;
      passed: boolean;
      lives: number;
      streak: number;
      bestStreak: number;
      review: ArcadeReviewItem[];
    }
  | ExpiredState;

export type MemoryTile = { id: string; text: string; matched: boolean };

export type MemoryState =
  | {
      kind: "MEMORY_MATCH";
      status: "ACTIVE";
      attemptId: string;
      pairs: number;
      moves: number;
      matchedCount: number;
      elapsedMs: number;
      tiles: MemoryTile[];
      fallback: boolean;
    }
  | {
      kind: "MEMORY_MATCH";
      status: "COMPLETED";
      attemptId: string;
      pairs: number;
      moves: number;
      matchedCount: number;
      elapsedMs: number;
      percentage: number;
      passed: boolean;
      practice: true;
      reason?: "completed" | "content_changed";
      tiles: MemoryTile[];
      fallback: boolean;
    }
  | {
      kind: "MEMORY_MATCH";
      status: "ENDED";
      attemptId: string;
      pairs: number;
      moves: number;
      matchedCount: number;
      elapsedMs: number;
      percentage: number;
      passed: boolean;
      practice: true;
      reason?: "completed" | "content_changed";
      tiles: MemoryTile[];
      fallback: boolean;
    }
  | ExpiredState;

export function isExpiredState(state: { status: string }): state is ExpiredState {
  return state.status === "EXPIRED";
}
