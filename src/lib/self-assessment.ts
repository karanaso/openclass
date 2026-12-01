import { z } from "zod";

export const SELF_ASSESSMENT_MIN_RATING = 1;
export const SELF_ASSESSMENT_MAX_RATING = 5;

export const SELF_ASSESSMENT_SECTIONS = ["learning", "experience"] as const;
export type SelfAssessmentSection = (typeof SELF_ASSESSMENT_SECTIONS)[number];

export const SELF_ASSESSMENT_ITEMS = [
  { id: "learningTask", section: "learning" },
  { id: "learningContent", section: "learning" },
  { id: "learningFocus", section: "learning" },
  { id: "learningPerseverance", section: "learning" },
  { id: "learningExplain", section: "learning" },
  { id: "experienceInstructions", section: "experience" },
  { id: "experienceDifficulty", section: "experience" },
  { id: "experienceLearning", section: "experience" },
  { id: "experienceEnjoyment", section: "experience" },
  { id: "experienceAgain", section: "experience" },
] as const;

export type SelfAssessmentItemId = (typeof SELF_ASSESSMENT_ITEMS)[number]["id"];
export type SelfAssessmentRatings = Record<SelfAssessmentItemId, number>;

export const SELF_ASSESSMENT_ITEM_IDS: SelfAssessmentItemId[] = SELF_ASSESSMENT_ITEMS.map((item) => item.id);

const ratingSchema = z
  .number()
  .int()
  .min(SELF_ASSESSMENT_MIN_RATING)
  .max(SELF_ASSESSMENT_MAX_RATING);

const ratingsShape = Object.fromEntries(
  SELF_ASSESSMENT_ITEMS.map((item) => [item.id, ratingSchema]),
) as Record<SelfAssessmentItemId, typeof ratingSchema>;

export const selfAssessmentRatingsSchema = z.object(ratingsShape).strict();

export const selfAssessmentSubmissionSchema = z.object({
  attemptId: z.string().trim().min(1),
  ratings: selfAssessmentRatingsSchema,
});

export function selfAssessmentItemsForSection(section: SelfAssessmentSection) {
  return SELF_ASSESSMENT_ITEMS.filter((item) => item.section === section);
}

export function parseSelfAssessmentRatings(value: unknown): SelfAssessmentRatings | null {
  const parsed = selfAssessmentRatingsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
