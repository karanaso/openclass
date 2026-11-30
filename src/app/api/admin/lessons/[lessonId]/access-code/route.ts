import { NextResponse } from "next/server";
import { regenerateAccessCode } from "@/server/services/lesson-access-codes";
import { withAdmin } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  return withAdmin(
    request,
    async ({ session }) => {
      const { lessonId } = await context.params;
      const accessCode = await regenerateAccessCode(session.userId, lessonId);
      return NextResponse.json({ accessCode });
    },
    { mutation: true },
  );
}
