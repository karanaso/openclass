import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/server/auth/guard";
import { clientIpFromHeaders } from "@/server/auth/rate-limit";
import {
  STUDENT_COOKIE,
  createStudentSessionToken,
  studentCookieOptions,
} from "@/server/auth/student";
import { withPublic } from "@/server/http";
import { hashShareToken } from "@/server/services/share-links";
import { resolveStudentAccess } from "@/server/services/student-access";
import { loginStudentAccount } from "@/server/student/accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  studentId: z.string().trim().regex(/^\d{8}$/),
  pin: z.string().trim().regex(/^\d{6}$/),
});

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  return withPublic(async () => {
    assertSameOrigin(request);
    const { token } = await context.params;
    const body = bodySchema.parse(await request.json());

    await resolveStudentAccess(token);

    const account = await loginStudentAccount({
      studentId: body.studentId,
      pin: body.pin,
      ip: clientIpFromHeaders(request.headers),
    });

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
      name: account.name,
      school: account.school,
    });
    response.cookies.set(STUDENT_COOKIE, sessionToken, studentCookieOptions());
    return response;
  });
}
