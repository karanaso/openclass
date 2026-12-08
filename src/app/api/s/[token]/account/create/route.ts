import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/server/auth/guard";
import {
  STUDENT_COOKIE,
  createStudentSessionToken,
  studentCookieOptions,
} from "@/server/auth/student";
import { withPublic } from "@/server/http";
import { hashShareToken } from "@/server/services/share-links";
import { resolveStudentAccess } from "@/server/services/student-access";
import { createStudentAccount } from "@/server/student/accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ name: z.string().min(1).max(200), school: z.string().max(400) });

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  return withPublic(async () => {
    assertSameOrigin(request);
    const { token } = await context.params;
    const body = bodySchema.parse(await request.json());

    await resolveStudentAccess(token);

    const { account, pin } = await createStudentAccount({ name: body.name, school: body.school });
    const sessionToken = await createStudentSessionToken({
      name: account.name,
      normalizedName: account.normalizedName,
      school: account.school,
      tokenHash: hashShareToken(token),
      studentAccountId: account.id,
      studentId: account.studentId,
    });

    const response = NextResponse.json({
      ok: true,
      studentId: account.studentId,
      pin,
      name: account.name,
      school: account.school,
    });
    response.cookies.set(STUDENT_COOKIE, sessionToken, studentCookieOptions());
    return response;
  });
}
