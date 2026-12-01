-- CreateEnum
CREATE TYPE "GameKind" AS ENUM ('MILLIONAIRE', 'SPEED_ROUND', 'SURVIVAL', 'MEMORY_MATCH');

-- AlterTable
ALTER TABLE "Attempt" ADD COLUMN "gameKind" "GameKind",
ADD COLUMN "state" JSONB;

-- Backfill existing game attempts as Millionaire
UPDATE "Attempt" SET "gameKind" = 'MILLIONAIRE' WHERE "mode" = 'GAME';

-- CreateIndex
CREATE INDEX "Attempt_lessonId_mode_gameKind_idx" ON "Attempt"("lessonId", "mode", "gameKind");
