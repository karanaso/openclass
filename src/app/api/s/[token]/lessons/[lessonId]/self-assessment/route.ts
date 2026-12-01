import { z } from "zod";
import { selfAssessmentSubmissionSchema } from "@/lib/self-assessment";
import { json, withPublic } from "@/server/http";
import { assertLessonInShare, requireStudentContext } from "@/server/student/guard";
import { getSelfAssessmentForStudent, submitSelfAssessment } from "@/server/services/self-assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({ attemptId: z.string().trim().min(1) });
const bodySchema = selfAssessmentSubmissionSchema.extend({
  locale: z.enum(["el", "en"]),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string; lessonId: string }> },
) {
  return withPublic(async () => {
    const { token, lessonId } = await context.params;
    const { share, session } = await requireStudentContext(request, token);
    assertLessonInShare(share, lessonId);
    const url = new URL(request.url);
    const { attemptId } = querySchema.parse({ attemptId: url.searchParams.get("attemptId") ?? undefined });

    const selfAssessment = await getSelfAssessmentForStudent(lessonId, attemptId, session.normalizedName);
    return json({ selfAssessment });
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string; lessonId: string }> },
) {
  return withPublic(async () => {
    const { token, lessonId } = await context.params;
    const { share, session } = await requireStudentContext(request, token);
    assertLessonInShare(share, lessonId);
    const body = bodySchema.parse(await request.json());

    const selfAssessment = await submitSelfAssessment({
      lessonId,
      attemptId: body.attemptId,
      normalizedStudentName: session.normalizedName,
      locale: body.locale,
      ratings: body.ratings,
    });
    return json({ selfAssessment });
  });
}
