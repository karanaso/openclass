import { z } from "zod";
import { json, withPublic } from "@/server/http";
import { assertLessonInShare, requireStudentContext } from "@/server/student/guard";
import { flipMemoryTiles } from "@/server/student/game";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  attemptId: z.string().min(1),
  tileIds: z.tuple([z.string().min(1), z.string().min(1)]),
  turnId: z.string().trim().min(1).max(100),
  locale: z.enum(["el", "en"]).default("el"),
});

export async function POST(request: Request, context: { params: Promise<{ token: string; lessonId: string }> }) {
  return withPublic(async () => {
    const { token, lessonId } = await context.params;
    const { share, session } = await requireStudentContext(request, token);
    assertLessonInShare(share, lessonId);
    const body = bodySchema.parse(await request.json());

    const outcome = await flipMemoryTiles({
      attemptId: body.attemptId,
      lessonId,
      normalizedStudentName: session.normalizedName,
      tileIds: body.tileIds,
      turnId: body.turnId,
      locale: body.locale,
    });
    return json(outcome);
  });
}
