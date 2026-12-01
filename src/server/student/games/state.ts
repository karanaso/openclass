import type { GameKind } from "@prisma/client";
import { z } from "zod";
import { AppError } from "@/lib/errors";

export const GAME_KINDS = ["MILLIONAIRE", "SPEED_ROUND", "SURVIVAL", "MEMORY_MATCH"] as const satisfies readonly GameKind[];

export const gameKindSchema = z.enum(GAME_KINDS);

export const speedStateSchema = z
  .object({
    questionStartedAt: z.string().datetime(),
    deadlineAt: z.string().datetime(),
  })
  .strict();

export const survivalStateSchema = z
  .object({
    lives: z.number().int().min(0).max(3),
    streak: z.number().int().min(0),
    bestStreak: z.number().int().min(0),
  })
  .strict();

export const memoryTileSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    cardId: z.string().trim().min(1).max(100),
    side: z.enum(["prompt", "answer"]),
  })
  .strict();

export const memoryStateSchema = z
  .object({
    tiles: z.array(memoryTileSchema).min(8).max(16),
    matchedTileIds: z.array(z.string().min(1)).max(16),
    moves: z.number().int().min(0),
    lastTurnId: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.tiles.length % 2 !== 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Memory boards must contain an even number of tiles", path: ["tiles"] });
    }

    const tileIds = new Set<string>();
    const cardSides = new Map<string, Set<string>>();
    for (const tile of value.tiles) {
      if (tileIds.has(tile.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Tile ids must be unique", path: ["tiles"] });
      }
      tileIds.add(tile.id);
      const sides = cardSides.get(tile.cardId) ?? new Set<string>();
      sides.add(tile.side);
      cardSides.set(tile.cardId, sides);
    }

    for (const [cardId, sides] of cardSides) {
      if (sides.size !== 2 || !sides.has("prompt") || !sides.has("answer")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Card ${cardId} must have exactly one prompt tile and one answer tile`,
          path: ["tiles"],
        });
      }
    }

    const matched = new Set(value.matchedTileIds);
    if (matched.size !== value.matchedTileIds.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Matched tile ids must be unique", path: ["matchedTileIds"] });
    }
    for (const tileId of matched) {
      if (!tileIds.has(tileId)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Matched tile ids must belong to the board", path: ["matchedTileIds"] });
      }
    }
  });

export type SpeedState = z.infer<typeof speedStateSchema>;
export type SurvivalState = z.infer<typeof survivalStateSchema>;
export type MemoryState = z.infer<typeof memoryStateSchema>;
export type MemoryTile = z.infer<typeof memoryTileSchema>;

export type ArcadeState = SpeedState | SurvivalState | MemoryState | null;

export function parseGameState(kind: GameKind, raw: unknown): ArcadeState {
  try {
    switch (kind) {
      case "MILLIONAIRE":
        return null;
      case "SPEED_ROUND":
        return speedStateSchema.parse(raw);
      case "SURVIVAL":
        return survivalStateSchema.parse(raw);
      case "MEMORY_MATCH":
        return memoryStateSchema.parse(raw);
      default:
        throw new AppError("invalid_game_kind", "Unknown game kind", 500);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("invalid_state", "The stored game state is invalid", 500);
  }
}

export type PublicMemoryTile = { id: string; text: string; matched: boolean };
export type PublicMemoryState = {
  pairs: number;
  moves: number;
  matchedCount: number;
  tiles: PublicMemoryTile[];
};

export function toPublicMemoryState(state: MemoryState, textByTileId: ReadonlyMap<string, string>): PublicMemoryState {
  const matched = new Set(state.matchedTileIds);
  return {
    pairs: state.tiles.length / 2,
    moves: state.moves,
    matchedCount: state.matchedTileIds.length / 2,
    tiles: state.tiles.map((tile) => ({
      id: tile.id,
      text: textByTileId.get(tile.id) ?? "",
      matched: matched.has(tile.id),
    })),
  };
}
