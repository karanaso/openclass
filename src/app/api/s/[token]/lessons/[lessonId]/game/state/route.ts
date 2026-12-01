import { z } from "zod";
import { json, withPublic } from "@/server/http";
import { assertLessonInShare, requireStudentContext } from "@/server/student/guard";
import { getGameState } from "@/server/student/game";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  attemptId: z.string().min(1),
  locale: z.enum(["el", "en"]).default("el"),
});

export async function GET(request: Request, context: { params: Promise<{ token: string; lessonId: string }> }) {
  return withPublic(async () => {
    const { token, lessonId } = await context.params;
    const { share, session } = await requireStudentContext(request, token);
    assertLessonInShare(share, lessonId);
    const url = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(url.searchParams));

    const state = await getGameState(
      query.attemptId,
      session.normalizedName,
      lessonId,
      query.locale,
    );
    return json({ state });
  });
}
