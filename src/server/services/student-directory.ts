import type { PrismaClient } from "@prisma/client";
import { normalizeStudentName } from "@/lib/names";
import { prisma as defaultPrisma } from "@/server/db";

export type StudentDirectoryClass = { id: string; name: string };

export type StudentDirectoryRow = {
  key: string;
  studentId: string | null;
  name: string;
  school: string;
  attempts: number;
  lessons: number;
  average: number | null;
  classes: StudentDirectoryClass[];
};

export const STUDENT_DIRECTORY_LIMIT = 50;

function isPractice(attempt: { mode: string; gameKind: string | null }): boolean {
  return attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH";
}

function identityKey(attempt: { studentAccountId: string | null; normalizedStudentName: string }): string {
  return attempt.studentAccountId ?? `name:${attempt.normalizedStudentName}`;
}

/**
 * Find students with completed graded attempts in classes owned by ownerId.
 * An all-digit query matches the exact Student ID; anything else matches the
 * normalized display name. Results are grouped account-first, then by name for
 * guests, and capped to keep the directory page bounded.
 */
export async function searchStudents(
  ownerId: string,
  query: string,
  db: PrismaClient = defaultPrisma,
  limit: number = STUDENT_DIRECTORY_LIMIT,
): Promise<StudentDirectoryRow[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const numeric = /^\d+$/.test(trimmed);
  const attempts = await db.attempt.findMany({
    where: {
      completedAt: { not: null },
      lesson: { class: { ownerId } },
      ...(numeric
        ? { studentAccount: { studentId: trimmed } }
        : { normalizedStudentName: { contains: normalizeStudentName(trimmed) } }),
    },
    select: {
      studentAccountId: true,
      studentName: true,
      normalizedStudentName: true,
      studentSchool: true,
      mode: true,
      gameKind: true,
      percentage: true,
      completedAt: true,
      lesson: { select: { id: true, class: { select: { id: true, name: true } } } },
      studentAccount: { select: { studentId: true } },
    },
    orderBy: { completedAt: "desc" },
  });

  const grouped = new Map<
    string,
    {
      normalizedName: string;
      studentId: string | null;
      name: string;
      school: string;
      percentages: number[];
      lessons: Set<string>;
      classes: Map<string, string>;
    }
  >();

  for (const attempt of attempts) {
    if (isPractice(attempt)) continue;
    const key = identityKey(attempt);
    const existing = grouped.get(key) ?? {
      normalizedName: attempt.normalizedStudentName,
      studentId: attempt.studentAccount?.studentId ?? null,
      name: attempt.studentName,
      school: attempt.studentSchool,
      percentages: [],
      lessons: new Set<string>(),
      classes: new Map<string, string>(),
    };
    existing.percentages.push(attempt.percentage);
    existing.lessons.add(attempt.lesson.id);
    existing.classes.set(attempt.lesson.class.id, attempt.lesson.class.name);
    grouped.set(key, existing);
  }

  return [...grouped.entries()]
    .map(([key, value]) => ({
      key,
      studentId: value.studentId,
      name: value.name,
      school: value.school,
      attempts: value.percentages.length,
      lessons: value.lessons.size,
      average:
        value.percentages.length === 0
          ? null
          : Math.round(value.percentages.reduce((sum, item) => sum + item, 0) / value.percentages.length),
      classes: [...value.classes.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, limit);
}
