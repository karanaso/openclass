import type { AttemptMode, GameKind, Prisma, QuestionType, ResourceKind } from "@prisma/client";
import { getPrisma } from "@/server/db";
import { getStorage } from "@/server/storage";
import type { Locale } from "@/lib/locale";
import { parseLessonSummary, pickSummaryText } from "@/lib/summary";
import { getLessonQuestionnaireSummary, type ClassSummary } from "./class-summary";

export type StudentOption = { id: string; text: string };
export type StudentQuestion = { id: string; type: QuestionType; prompt: string; options: StudentOption[] };
export type StudentCard = { id: string; prompt: string; answer: string };
export type StudentResource = {
  id: string;
  kind: ResourceKind;
  title: string;
  description: string | null;
  url: string;
  youtubeId: string | null;
  sourcePage: number | null;
};
export type StudentFeedback = {
  questionId: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string;
  sourcePage: number;
};
export type QuestionnaireResult = {
  attemptId: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  durationMs: number;
  completedAt: string;
  feedback: StudentFeedback[];
  classSummary: ClassSummary | null;
};
export type StudentRubricAttempt = {
  attemptId: string;
  mode: AttemptMode;
  gameKind: GameKind | null;
  completedAt: string;
};
export function pickTranslation<T extends { locale: string }>(
  translations: T[],
  locale: string,
  primary: string,
): { translation: T | undefined; fallback: boolean } {
  const exact = translations.find((item) => item.locale === locale);
  if (exact) return { translation: exact, fallback: false };
  const fallback = translations.find((item) => item.locale === primary) ?? translations[0];
  return { translation: fallback, fallback: Boolean(fallback) && locale !== primary };
}

export function toStudentQuestion(
  question: {
    id: string;
    type: QuestionType;
    translations: Array<{ locale: string; prompt: string; options: Prisma.JsonValue; explanation: string }>;
  },
  locale: string,
  primary: string,
): { question: StudentQuestion; fallback: boolean } | null {
  const { translation, fallback } = pickTranslation(question.translations, locale, primary);
  if (!translation) return null;
  const options = Array.isArray(translation.options) ? (translation.options as StudentOption[]) : [];
  return {
    question: { id: question.id, type: question.type, prompt: translation.prompt, options },
    fallback,
  };
}

const questionInclude = {
  translations: true,
} satisfies Prisma.QuestionInclude;

export async function loadLessonForStudent(input: {
  lessonId: string;
  locale: Locale;
  token: string;
  normalizedStudentName: string;
}) {
  const db = await getPrisma();
  const [lesson, rubricAttemptRow] = await Promise.all([
    db.lesson.findUnique({
    where: { id: input.lessonId },
    include: {
      class: true,
      cards: { orderBy: { position: "asc" }, include: { translations: true } },
      resources: {
        where: { status: "APPROVED" },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      },
      questions: { orderBy: { position: "asc" }, include: questionInclude },
      attempts: {
        where: {
          normalizedStudentName: input.normalizedStudentName,
          mode: "QUESTIONNAIRE",
          completedAt: { not: null },
        },
        orderBy: { completedAt: "desc" },
        take: 1,
        include: {
          answers: {
            include: {
              question: { include: questionInclude },
            },
          },
        },
      },
      drafts: {
        where: { normalizedStudentName: input.normalizedStudentName },
        take: 1,
      },
      deckViews: {
        where: { normalizedStudentName: input.normalizedStudentName },
        take: 1,
      },
    },
    }),
    db.attempt.findFirst({
      where: {
        lessonId: input.lessonId,
        normalizedStudentName: input.normalizedStudentName,
        mode: { in: ["QUESTIONNAIRE", "GAME"] },
        completedAt: { not: null },
      },
      orderBy: [{ completedAt: "desc" }, { createdAt: "desc" }],
      select: { id: true, mode: true, gameKind: true, completedAt: true },
    }),
  ]);
  if (!lesson) return null;

  const primary = lesson.sourceLocale;
  let fallbackUsed = false;

  const parsedSummary = parseLessonSummary(lesson.summary);
  let summary: { text: string } | null = null;
  if (parsedSummary) {
    const picked = pickSummaryText(parsedSummary, input.locale, primary as Locale);
    if (picked.fallback) fallbackUsed = true;
    if (picked.text) summary = { text: picked.text };
  }

  const cards: StudentCard[] = lesson.cards
    .map((card) => {
      const { translation, fallback } = pickTranslation(card.translations, input.locale, primary);
      if (!translation) return null;
      if (fallback) fallbackUsed = true;
      return { id: card.id, prompt: translation.prompt, answer: translation.answer };
    })
    .filter((card): card is StudentCard => Boolean(card));

  const questionnaire: StudentQuestion[] = [];
  for (const question of lesson.questions.filter((item) => item.mode === "QUESTIONNAIRE")) {
    const mapped = toStudentQuestion(question, input.locale, primary);
    if (mapped) {
      if (mapped.fallback) fallbackUsed = true;
      questionnaire.push(mapped.question);
    }
  }

  const game: StudentQuestion[] = [];
  for (const question of lesson.questions.filter((item) => item.mode === "GAME")) {
    const mapped = toStudentQuestion(question, input.locale, primary);
    if (mapped) {
      if (mapped.fallback) fallbackUsed = true;
      game.push(mapped.question);
    }
  }

  const sourceAvailable = lesson.storageKey
    ? (await getStorage())
        .exists(lesson.storageKey)
        .catch(() => false)
    : false;
  const sourceDocument = sourceAvailable
    ? {
        url: `/api/s/${encodeURIComponent(input.token)}/lessons/${lesson.id}/source`,
        filename: lesson.originalFilename,
      }
    : null;

  const resources: StudentResource[] = lesson.resources.map((resource) => ({
    id: resource.id,
    kind: resource.kind,
    title: resource.title,
    description: resource.description,
    url: resource.url,
    youtubeId: resource.youtubeId,
    sourcePage: resource.sourcePage,
  }));

  const existingAttempt = lesson.attempts[0];
  let existingResult: QuestionnaireResult | null = null;
  if (existingAttempt) {
    const feedback: StudentFeedback[] = lesson.questions
      .filter((question) => question.mode === "QUESTIONNAIRE")
      .map((question) => {
        const answer = existingAttempt.answers.find((item) => item.questionId === question.id);
        const { translation } = pickTranslation(question.translations, input.locale, primary);
        return {
          questionId: question.id,
          selectedOptionId: answer?.selectedOptionId ?? null,
          correctOptionId: question.correctOptionId,
          isCorrect: answer?.isCorrect ?? false,
          explanation: translation?.explanation ?? "",
          sourcePage: question.sourcePage,
        };
      });
    existingResult = {
      attemptId: existingAttempt.id,
      score: existingAttempt.score,
      maxScore: existingAttempt.maxScore,
      percentage: existingAttempt.percentage,
      passed: existingAttempt.passed,
      durationMs: existingAttempt.durationMs,
      completedAt: existingAttempt.completedAt?.toISOString() ?? existingAttempt.createdAt.toISOString(),
      feedback,
      classSummary: await getLessonQuestionnaireSummary(lesson.id, existingAttempt.percentage),
    };
  }

  const rubricAttempt: StudentRubricAttempt | null =
    rubricAttemptRow?.completedAt
      ? {
          attemptId: rubricAttemptRow.id,
          mode: rubricAttemptRow.mode,
          gameKind: rubricAttemptRow.gameKind,
          completedAt: rubricAttemptRow.completedAt.toISOString(),
        }
      : null;

  return {
    lesson: {
      id: lesson.id,
      title: lesson.title,
      classId: lesson.classId,
      className: lesson.class.name,
      status: lesson.status,
      sourceLocale: primary,
      retakeEnabled: lesson.retakeEnabled,
      passThreshold: lesson.passThreshold,
    },
    summary,
    cards,
    questionnaire,
    game,
    resources,
    sourceDocument,
    existingResult,
    rubricAttempt,
    draftAnswers: (lesson.drafts[0]?.answers as Record<string, string> | undefined) ?? {},
    deckViewed: lesson.deckViews.length > 0,
    fallbackUsed,
    contentLocale: input.locale,
    primaryLocale: primary,
  };
}

export type StudentLessonData = NonNullable<Awaited<ReturnType<typeof loadLessonForStudent>>>;
