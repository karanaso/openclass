import { describe, expect, it } from "vitest";
import {
  gameKindSchema,
  memoryStateSchema,
  parseGameState,
  survivalStateSchema,
  toPublicMemoryState,
  type MemoryState,
} from "@/server/student/games/state";

function memoryState(): MemoryState {
  const tiles = Array.from({ length: 4 }, (_, index) => [
    { id: `tile-${index}-prompt`, cardId: `card-${index}`, side: "prompt" as const },
    { id: `tile-${index}-answer`, cardId: `card-${index}`, side: "answer" as const },
  ]).flat();
  return {
    tiles,
    matchedTileIds: ["tile-0-prompt", "tile-0-answer"],
    moves: 3,
  };
}

describe("game kind schema", () => {
  it("accepts every supported game kind", () => {
    expect(gameKindSchema.options).toEqual(["MILLIONAIRE", "SPEED_ROUND", "SURVIVAL", "MEMORY_MATCH"]);
  });
});

describe("game state schemas", () => {
  it("accepts a valid Speed Round state", () => {
    const now = new Date();
    const state = parseGameState("SPEED_ROUND", {
      questionStartedAt: now.toISOString(),
      deadlineAt: new Date(now.getTime() + 15_000).toISOString(),
    });
    expect(state).toMatchObject({ questionStartedAt: now.toISOString() });
  });

  it("rejects answer keys in a Speed Round state", () => {
    const now = new Date().toISOString();
    expect(() =>
      parseGameState("SPEED_ROUND", {
        questionStartedAt: now,
        deadlineAt: now,
        correctOptionId: "a",
      }),
    ).toThrowError(expect.objectContaining({ code: "invalid_state" }));
  });

  it("accepts a valid Survival state and rejects impossible lives", () => {
    expect(parseGameState("SURVIVAL", { lives: 3, streak: 2, bestStreak: 4 })).toEqual({
      lives: 3,
      streak: 2,
      bestStreak: 4,
    });
    expect(survivalStateSchema.safeParse({ lives: 4, streak: 0, bestStreak: 0 }).success).toBe(false);
    expect(survivalStateSchema.safeParse({ lives: 3, streak: 0, bestStreak: 0, score: 99 }).success).toBe(false);
  });

  it("accepts a valid Memory Match state", () => {
    expect(memoryStateSchema.safeParse(memoryState()).success).toBe(true);
  });

  it("rejects duplicate tiles and incomplete card pairs", () => {
    const duplicate = memoryState();
    duplicate.tiles[1] = { ...duplicate.tiles[0] };
    expect(memoryStateSchema.safeParse(duplicate).success).toBe(false);

    const incomplete = memoryState();
    incomplete.tiles = incomplete.tiles.filter((tile) => tile.id !== "tile-0-answer");
    expect(memoryStateSchema.safeParse(incomplete).success).toBe(false);
  });

  it("rejects matched tiles outside the board", () => {
    const state = { ...memoryState(), matchedTileIds: ["missing-tile"] };
    expect(memoryStateSchema.safeParse(state).success).toBe(false);
  });

  it("returns null for Millionaire, which keeps its legacy columns", () => {
    expect(parseGameState("MILLIONAIRE", { anything: true })).toBeNull();
  });
});

describe("memory public projection", () => {
  it("returns text and matched flags without card identities", () => {
    const text = new Map([
      ["tile-0-prompt", "Prompt zero"],
      ["tile-0-answer", "Answer zero"],
      ["tile-1-prompt", "Prompt one"],
      ["tile-1-answer", "Answer one"],
      ["tile-2-prompt", "Prompt two"],
      ["tile-2-answer", "Answer two"],
      ["tile-3-prompt", "Prompt three"],
      ["tile-3-answer", "Answer three"],
    ]);
    const publicState = toPublicMemoryState(memoryState(), text);

    expect(publicState.pairs).toBe(4);
    expect(publicState.moves).toBe(3);
    expect(publicState.matchedCount).toBe(1);
    expect(publicState.tiles.find((tile) => tile.id === "tile-0-prompt")).toEqual({
      id: "tile-0-prompt",
      text: "Prompt zero",
      matched: true,
    });
    expect(JSON.stringify(publicState)).not.toContain("cardId");
    expect(Object.keys(publicState.tiles[0]).sort()).toEqual(["id", "matched", "text"]);
  });
});
