-- DropIndex
DROP INDEX "Class_position_idx";

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "summary" JSONB;
