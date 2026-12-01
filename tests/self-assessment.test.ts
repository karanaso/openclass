import { describe, expect, it } from "vitest";
import {
  SELF_ASSESSMENT_ITEMS,
  SELF_ASSESSMENT_MAX_RATING,
  SELF_ASSESSMENT_MIN_RATING,
  parseSelfAssessmentRatings,
  selfAssessmentItemsForSection,
  selfAssessmentRatingsSchema,
  selfAssessmentSubmissionSchema,
  type SelfAssessmentRatings,
} from "@/lib/self-assessment";

function validRatings(): SelfAssessmentRatings {
  return {
    learningTask: 4,
    learningContent: 3,
    learningFocus: 5,
    learningPerseverance: 2,
    learningExplain: 4,
    experienceInstructions: 5,
    experienceDifficulty: 3,
    experienceLearning: 4,
    experienceEnjoyment: 5,
    experienceAgain: 4,
  };
}

describe("fixed self-assessment rubric", () => {
  it("defines ten ordered statements split into two sections", () => {
    expect(SELF_ASSESSMENT_ITEMS).toHaveLength(10);
    expect(SELF_ASSESSMENT_ITEMS.map((item) => item.id)).toEqual([
      "learningTask",
      "learningContent",
      "learningFocus",
      "learningPerseverance",
      "learningExplain",
      "experienceInstructions",
      "experienceDifficulty",
      "experienceLearning",
      "experienceEnjoyment",
      "experienceAgain",
    ]);
    expect(selfAssessmentItemsForSection("learning")).toHaveLength(5);
    expect(selfAssessmentItemsForSection("experience")).toHaveLength(5);
    expect(selfAssessmentItemsForSection("learning").every((item) => item.section === "learning")).toBe(true);
    expect(selfAssessmentItemsForSection("experience").every((item) => item.section === "experience")).toBe(true);
  });

  it("accepts a complete set of ratings from one to five", () => {
    const ratings = validRatings();
    expect(selfAssessmentRatingsSchema.parse(ratings)).toEqual(ratings);
    expect(parseSelfAssessmentRatings(ratings)).toEqual(ratings);
    expect(
      selfAssessmentSubmissionSchema.parse({ attemptId: "attempt-1", ratings }).ratings,
    ).toEqual(ratings);
  });

  it("requires every statement and rejects extra statements", () => {
    const missing = validRatings();
    delete (missing as Partial<SelfAssessmentRatings>).learningTask;
    expect(selfAssessmentRatingsSchema.safeParse(missing).success).toBe(false);

    expect(
      selfAssessmentRatingsSchema.safeParse({ ...validRatings(), unrelatedItem: 4 }).success,
    ).toBe(false);
  });

  it("rejects out-of-range and non-integer ratings", () => {
    expect(
      selfAssessmentRatingsSchema.safeParse({ ...validRatings(), learningTask: SELF_ASSESSMENT_MIN_RATING - 1 })
        .success,
    ).toBe(false);
    expect(
      selfAssessmentRatingsSchema.safeParse({ ...validRatings(), learningTask: SELF_ASSESSMENT_MAX_RATING + 1 })
        .success,
    ).toBe(false);
    expect(
      selfAssessmentRatingsSchema.safeParse({ ...validRatings(), learningTask: 4.5 }).success,
    ).toBe(false);
    expect(
      selfAssessmentRatingsSchema.safeParse({ ...validRatings(), learningTask: "4" }).success,
    ).toBe(false);
  });

  it("treats malformed stored ratings as absent", () => {
    expect(parseSelfAssessmentRatings(null)).toBeNull();
    expect(parseSelfAssessmentRatings("bad")).toBeNull();
    expect(parseSelfAssessmentRatings([])).toBeNull();
    expect(parseSelfAssessmentRatings({})).toBeNull();
    expect(parseSelfAssessmentRatings({ ...validRatings(), experienceAgain: 9 })).toBeNull();
  });
});
