import type { AttemptMode, GameKind, PrismaClient } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { AppError } from "@/lib/errors";
import {
  SELF_ASSESSMENT_ITEM_IDS,
  SELF_ASSESSMENT_ITEMS,
  parseSelfAssessmentRatings,
  type SelfAssessmentItemId,
  type SelfAssessmentRatings,
  type SelfAssessmentSection,
} from "@/lib/self-assessment";
import { requireOwnedAttempt } from "@/server/repositories/ownership";

export type AttemptRow = {
  id: string;
  studentName: string;
  studentSchool: string;
  mode: AttemptMode;
  gameKind: GameKind | null;
  practice: boolean;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  durationMs: number;
  reachedLevel: number | null;
  completedAt: string;
};

export type GameKindStat = {
  kind: GameKind;
  count: number;
  average: number | null;
  practice: boolean;
};

export type QuestionStats = {
  questionId: string;
  prompt: string;
  correctRate: number;
  answered: number;
  options: Array<{ id: string; text: string; count: number }>;
};

export type ScoreBand = { band: string; count: number };
export type ModeStat = { mode: AttemptMode; count: number; average: number | null };
export type StudentStat = {
  normalizedName: string;
  name: string;
  attempts: number;
  best: number;
  average: number;
  latestAt: string;
};

export type SelfAssessmentItemStat = {
  id: SelfAssessmentItemId;
  section: SelfAssessmentSection;
  responses: number;
  average: number | null;
  distribution: [number, number, number, number, number];
};

export type SelfAssessmentActivityStat = {
  key: "overall" | "questionnaire" | "game" | GameKind;
  responses: number;
  average: number | null;
};

export type SelfAssessmentStats = {
  eligibleAttempts: number;
  submitted: number;
  participation: number | null;
  items: SelfAssessmentItemStat[];
  byActivity: SelfAssessmentActivityStat[];
};

export type LessonResults = {
  lesson: { id: string; title: string; classId: string; passThreshold: number };
  attempts: AttemptRow[];
  stats: {
    count: number;
    uniqueStudents: number;
    average: number | null;
    median: number | null;
    passRate: number | null;
    questionnaireCount: number;
    gameCount: number;
    practiceCount: number;
  };
  scoreDistribution: ScoreBand[];
  modeStats: ModeStat[];
  gameKinds: GameKindStat[];
  students: StudentStat[];
  questions: QuestionStats[];
  selfAssessment: SelfAssessmentStats;
  deckViews: number;
};

export type LessonDashboardSummary = {
  attempts: number;
  uniqueStudents: number;
  average: number | null;
  passRate: number | null;
  practiceCount: number;
  selfAssessment: {
    submitted: number;
    eligible: number;
    participation: number | null;
  };
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[middle - 1] + sorted[middle]) / 2) : sorted[middle];
}

export async function getLessonDashboardSummary(
  ownerId: string,
  lessonId: string,
  db?: PrismaClient,
): Promise<LessonDashboardSummary> {
  db = db ?? (await getPrisma());
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, class: { ownerId } },
    select: {
      attempts: {
        where: { completedAt: { not: null } },
        select: {
          normalizedStudentName: true,
          mode: true,
          gameKind: true,
          percentage: true,
          passed: true,
          selfAssessment: { select: { ratings: true } },
        },
      },
    },
  });
  if (!lesson) throw new AppError("not_found", "Lesson not found", 404);

  const attempts = lesson.attempts;
  const practiceCount = attempts.filter(
    (attempt) => attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH",
  ).length;
  const graded = attempts.filter(
    (attempt) => !(attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH"),
  );
  const average =
    graded.length === 0
      ? null
      : Math.round(graded.reduce((sum, attempt) => sum + attempt.percentage, 0) / graded.length);
  const passRate =
    graded.length === 0
      ? null
      : Math.round((graded.filter((attempt) => attempt.passed).length / graded.length) * 100);
  const submitted = attempts.filter((attempt) =>
    attempt.selfAssessment ? parseSelfAssessmentRatings(attempt.selfAssessment.ratings) !== null : false,
  ).length;

  return {
    attempts: attempts.length,
    uniqueStudents: new Set(attempts.map((attempt) => attempt.normalizedStudentName)).size,
    average,
    passRate,
    practiceCount,
    selfAssessment: {
      submitted,
      eligible: attempts.length,
      participation:
        attempts.length === 0 || submitted === 0
          ? null
          : Math.round((submitted / attempts.length) * 100),
    },
  };
}

export async function getLessonResults(
  ownerId: string,
  lessonId: string,
  db?: PrismaClient,
): Promise<LessonResults> {
  db = db ?? (await getPrisma());
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, class: { ownerId } },
    select: {
      id: true,
      title: true,
      classId: true,
      passThreshold: true,
      sourceLocale: true,
      questions: {
        where: { mode: "QUESTIONNAIRE" },
        orderBy: { position: "asc" },
        include: { translations: true },
      },
      attempts: {
        where: { completedAt: { not: null } },
        orderBy: { completedAt: "desc" },
        include: { answers: true },
      },
      selfAssessments: {
        include: {
          attempt: { select: { mode: true, gameKind: true, completedAt: true } },
        },
      },
      deckViews: { select: { id: true } },
    },
  });
  if (!lesson) throw new AppError("not_found", "Lesson not found", 404);

  const attempts: AttemptRow[] = lesson.attempts.map((attempt) => {
    const gameKind = attempt.mode === "GAME" ? (attempt.gameKind ?? "MILLIONAIRE") : null;
    return {
      id: attempt.id,
      studentName: attempt.studentName,
      studentSchool: attempt.studentSchool,
      mode: attempt.mode,
      gameKind,
      practice: gameKind === "MEMORY_MATCH",
      score: attempt.score,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      passed: attempt.passed,
      durationMs: attempt.durationMs,
      reachedLevel: attempt.reachedLevel,
      completedAt: (attempt.completedAt ?? attempt.createdAt).toISOString(),
    };
  });

  const questionnaireAttempts = lesson.attempts.filter((attempt) => attempt.mode === "QUESTIONNAIRE");
  const gameAttempts = lesson.attempts.filter((attempt) => attempt.mode === "GAME");
  const gradedAttempts = attempts.filter((attempt) => !attempt.practice);
  const practiceAttempts = attempts.filter((attempt) => attempt.practice);
  const gradedGameAttempts = gradedAttempts.filter((attempt) => attempt.mode === "GAME");
  const percentages = gradedAttempts.map((attempt) => attempt.percentage);
  const averageOf = (values: number[]) =>
    values.length === 0 ? null : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

  const bands = [
    { band: "0-20", min: 0, max: 20 },
    { band: "21-40", min: 21, max: 40 },
    { band: "41-60", min: 41, max: 60 },
    { band: "61-80", min: 61, max: 80 },
    { band: "81-100", min: 81, max: 100 },
  ];
  const scoreDistribution = bands.map((band) => ({
    band: band.band,
    count: percentages.filter((percentage) => percentage >= band.min && percentage <= band.max).length,
  }));

  const modeStats: ModeStat[] = [
    {
      mode: "QUESTIONNAIRE",
      count: questionnaireAttempts.length,
      average: averageOf(questionnaireAttempts.map((attempt) => attempt.percentage)),
    },
    {
      mode: "GAME",
      count: gradedGameAttempts.length,
      average: averageOf(gradedGameAttempts.map((attempt) => attempt.percentage)),
    },
  ];

  const gameKindOrder: GameKind[] = ["MILLIONAIRE", "SPEED_ROUND", "SURVIVAL", "MEMORY_MATCH"];
  const gameKinds: GameKindStat[] = gameKindOrder
    .map((kind) => {
      const matching = attempts.filter((attempt) => attempt.gameKind === kind);
      const practice = kind === "MEMORY_MATCH";
      return {
        kind,
        count: matching.length,
        average: practice ? null : averageOf(matching.map((attempt) => attempt.percentage)),
        practice,
      };
    })
    .filter((item) => item.count > 0);

  const selfAssessmentResponses: Array<{
    ratings: SelfAssessmentRatings;
    mode: AttemptMode;
    gameKind: GameKind | null;
  }> = [];
  for (const response of lesson.selfAssessments) {
    const ratings = parseSelfAssessmentRatings(response.ratings);
    if (!ratings || !response.attempt.completedAt) continue;
    selfAssessmentResponses.push({
      ratings,
      mode: response.attempt.mode,
      gameKind: response.attempt.gameKind,
    });
  }

  const selfAssessmentItems: SelfAssessmentItemStat[] = SELF_ASSESSMENT_ITEMS.map((item) => {
    const values = selfAssessmentResponses.map((response) => response.ratings[item.id]);
    const distribution: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    for (const value of values) distribution[value - 1] += 1;
    const average =
      values.length === 0
        ? null
        : Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
    return {
      id: item.id,
      section: item.section,
      responses: values.length,
      average,
      distribution,
    };
  });

  const activityStat = (
    key: SelfAssessmentActivityStat["key"],
    predicate: (response: (typeof selfAssessmentResponses)[number]) => boolean,
  ): SelfAssessmentActivityStat | null => {
    const matching = selfAssessmentResponses.filter(predicate);
    if (matching.length === 0) return null;
    const values = matching.flatMap((response) =>
      SELF_ASSESSMENT_ITEM_IDS.map((id) => response.ratings[id]),
    );
    return {
      key,
      responses: matching.length,
      average: Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10,
    };
  };

  const selfAssessmentByActivity = [
    activityStat("overall", () => true),
    activityStat("questionnaire", (response) => response.mode === "QUESTIONNAIRE"),
    activityStat("game", (response) => response.mode === "GAME"),
    ...gameKindOrder.map((kind) =>
      activityStat(
        kind,
        (response) =>
          response.mode === "GAME" && (response.gameKind ?? "MILLIONAIRE") === kind,
      ),
    ),
  ].filter((item): item is SelfAssessmentActivityStat => item !== null);

  const submitted = selfAssessmentResponses.length;
  const selfAssessment: SelfAssessmentStats = {
    eligibleAttempts: attempts.length,
    submitted,
    participation:
      attempts.length === 0 || submitted === 0
        ? null
        : Math.round((submitted / attempts.length) * 100),
    items: selfAssessmentItems,
    byActivity: selfAssessmentByActivity,
  };

  const studentMap = new Map<
    string,
    { name: string; percentages: number[]; latest: string }
  >();
  const isPracticeAttempt = (attempt: { mode: AttemptMode; gameKind: GameKind | null }) =>
    attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH";
  for (const attempt of lesson.attempts.filter((item) => !isPracticeAttempt(item))) {
    const completedAt = (attempt.completedAt ?? attempt.createdAt).toISOString();
    const existing = studentMap.get(attempt.normalizedStudentName);
    if (existing) {
      existing.percentages.push(attempt.percentage);
      if (completedAt > existing.latest) {
        existing.latest = completedAt;
        existing.name = attempt.studentName;
      }
    } else {
      studentMap.set(attempt.normalizedStudentName, {
        name: attempt.studentName,
        percentages: [attempt.percentage],
        latest: completedAt,
      });
    }
  }
  const students: StudentStat[] = [...studentMap.entries()]
    .map(([normalizedName, value]) => ({
      normalizedName,
      name: value.name,
      attempts: value.percentages.length,
      best: Math.max(...value.percentages),
      average: averageOf(value.percentages) ?? 0,
      latestAt: value.latest,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const questions: QuestionStats[] = lesson.questions.map((question) => {
    const translation =
      question.translations.find((item) => item.locale === lesson.sourceLocale) ?? question.translations[0];
    const options = Array.isArray(translation?.options)
      ? (translation.options as Array<{ id: string; text: string }>)
      : [];
    const answers = questionnaireAttempts
      .flatMap((attempt) => attempt.answers)
      .filter((answer) => answer.questionId === question.id);
    const correct = answers.filter((answer) => answer.isCorrect).length;
    return {
      questionId: question.id,
      prompt: translation?.prompt ?? "",
      correctRate: answers.length === 0 ? 0 : Math.round((correct / answers.length) * 100),
      answered: answers.length,
      options: options.map((option) => ({
        ...option,
        count: answers.filter((answer) => answer.selectedOptionId === option.id).length,
      })),
    };
  });
  questions.sort((a, b) => a.correctRate - b.correctRate);

  return {
    lesson: {
      id: lesson.id,
      title: lesson.title,
      classId: lesson.classId,
      passThreshold: lesson.passThreshold,
    },
    attempts,
    stats: {
      count: attempts.length,
      uniqueStudents: new Set(lesson.attempts.map((attempt) => attempt.normalizedStudentName)).size,
      average: averageOf(percentages),
      median: median(percentages),
      passRate:
        gradedAttempts.length === 0
          ? null
          : Math.round((gradedAttempts.filter((attempt) => attempt.passed).length / gradedAttempts.length) * 100),
      questionnaireCount: questionnaireAttempts.length,
      gameCount: gameAttempts.length,
      practiceCount: practiceAttempts.length,
    },
    scoreDistribution,
    modeStats,
    gameKinds,
    students,
    questions,
    selfAssessment,
    deckViews: lesson.deckViews.length,
  };
}

export type ClassResults = {
  class: { id: string; name: string };
  lessons: Array<{
    id: string;
    title: string;
    attempts: number;
    practiceCount: number;
    average: number | null;
    passRate: number | null;
  }>;
  students: Array<{ normalizedName: string; name: string; attempts: number; average: number | null; lessons: number }>;
  stats: { attempts: number; practiceCount: number; students: number; average: number | null };
};

export async function getClassResults(
  ownerId: string,
  classId: string,
  db?: PrismaClient,
): Promise<ClassResults> {
  db = db ?? (await getPrisma());
  const classroom = await db.class.findFirst({
    where: { id: classId, ownerId },
    include: {
      lessons: {
        orderBy: { createdAt: "desc" },
        include: { attempts: { where: { completedAt: { not: null } } } },
      },
    },
  });
  if (!classroom) throw new AppError("not_found", "Class not found", 404);

  const isPractice = (attempt: { mode: AttemptMode; gameKind: GameKind | null }) =>
    attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH";

  const lessons = classroom.lessons.map((lesson) => {
    const graded = lesson.attempts.filter((attempt) => !isPractice(attempt));
    const practiceCount = lesson.attempts.length - graded.length;
    const percentages = graded.map((attempt) => attempt.percentage);
    return {
      id: lesson.id,
      title: lesson.title,
      attempts: graded.length,
      practiceCount,
      average:
        percentages.length === 0
          ? null
          : Math.round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length),
      passRate:
        graded.length === 0
          ? null
          : Math.round((graded.filter((attempt) => attempt.passed).length / graded.length) * 100),
    };
  });

  const studentMap = new Map<string, { name: string; percentages: number[]; lessons: Set<string> }>();
  for (const lesson of classroom.lessons) {
    for (const attempt of lesson.attempts.filter((item) => !isPractice(item))) {
      const existing = studentMap.get(attempt.normalizedStudentName) ?? {
        name: attempt.studentName,
        percentages: [],
        lessons: new Set<string>(),
      };
      existing.percentages.push(attempt.percentage);
      existing.lessons.add(lesson.id);
      studentMap.set(attempt.normalizedStudentName, existing);
    }
  }

  const students = [...studentMap.entries()].map(([normalizedName, value]) => ({
    normalizedName,
    name: value.name,
    attempts: value.percentages.length,
    average: Math.round(value.percentages.reduce((sum, item) => sum + item, 0) / value.percentages.length),
    lessons: value.lessons.size,
  }));

  const allPercentages = students.flatMap((student) => [student.average]);
  return {
    class: { id: classroom.id, name: classroom.name },
    lessons,
    students: students.sort((a, b) => a.name.localeCompare(b.name)),
    stats: {
      attempts: lessons.reduce((sum, lesson) => sum + lesson.attempts, 0),
      practiceCount: lessons.reduce((sum, lesson) => sum + lesson.practiceCount, 0),
      students: students.length,
      average:
        allPercentages.length === 0
          ? null
          : Math.round(allPercentages.reduce((sum, value) => sum + value, 0) / allPercentages.length),
    },
  };
}

export async function deleteAttempt(
  ownerId: string,
  attemptId: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const attempt = await requireOwnedAttempt(ownerId, attemptId, db);
  await db.attempt.delete({ where: { id: attempt.id } });
  return { ok: true };
}

export async function getAttemptForStudent(
  lessonId: string,
  attemptId: string,
  normalizedStudentName: string,
  db?: PrismaClient,
) {
  db = db ?? (await getPrisma());
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, lessonId, normalizedStudentName, completedAt: { not: null } },
    include: { answers: true },
  });
  if (!attempt) throw new AppError("not_found", "Attempt not found", 404);
  return attempt;
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  return [columns.join(","), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\r\n");
}

export async function exportLessonCsv(
  ownerId: string,
  lessonId: string,
  db?: PrismaClient,
): Promise<string> {
  db = db ?? (await getPrisma());
  const results = await getLessonResults(ownerId, lessonId, db);
  return toCsv(
    results.attempts.map((attempt) => ({
      lesson: results.lesson.title,
      student: attempt.studentName,
      school: attempt.studentSchool,
      mode: attempt.mode,
      game_kind: attempt.gameKind ?? "",
      practice: attempt.practice,
      score: attempt.score,
      max_score: attempt.maxScore,
      percentage: attempt.percentage,
      passed: attempt.passed,
      duration_ms: attempt.durationMs,
      completed_at: attempt.completedAt,
    })),
    [
      "lesson",
      "student",
      "school",
      "mode",
      "game_kind",
      "practice",
      "score",
      "max_score",
      "percentage",
      "passed",
      "duration_ms",
      "completed_at",
    ],
  );
}

export async function exportClassCsv(
  ownerId: string,
  classId: string,
  db?: PrismaClient,
): Promise<string> {
  db = db ?? (await getPrisma());
  const classroom = await db.class.findFirst({
    where: { id: classId, ownerId },
    include: {
      lessons: {
        include: {
          attempts: {
            where: { completedAt: { not: null } },
            orderBy: { completedAt: "asc" },
          },
        },
      },
    },
  });
  if (!classroom) throw new AppError("not_found", "Class not found", 404);

  const rows = classroom.lessons.flatMap((lesson) =>
    lesson.attempts.map((attempt) => ({
      class: classroom.name,
      lesson: lesson.title,
      student: attempt.studentName,
      school: attempt.studentSchool,
      mode: attempt.mode,
      game_kind: attempt.mode === "GAME" ? (attempt.gameKind ?? "MILLIONAIRE") : "",
      practice: attempt.mode === "GAME" && (attempt.gameKind ?? "MILLIONAIRE") === "MEMORY_MATCH",
      score: attempt.score,
      max_score: attempt.maxScore,
      percentage: attempt.percentage,
      passed: attempt.passed,
      duration_ms: attempt.durationMs,
      completed_at: (attempt.completedAt ?? attempt.createdAt).toISOString(),
    })),
  );

  return toCsv(rows, [
    "class",
    "lesson",
    "student",
    "school",
    "mode",
    "game_kind",
    "practice",
    "score",
    "max_score",
    "percentage",
    "passed",
    "duration_ms",
    "completed_at",
  ]);
}
