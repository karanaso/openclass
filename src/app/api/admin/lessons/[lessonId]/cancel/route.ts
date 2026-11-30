import { json, withAdmin } from "@/server/http";
import { cancelLesson } from "@/server/services/lesson-control";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  return withAdmin(
    request,
    async ({ session }) => {
      const { lessonId } = await context.params;
      const lesson = await cancelLesson(session.userId, lessonId);
      return json({ lesson });
    },
    { mutation: true },
  );
}
