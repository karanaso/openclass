import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, requireSuperAdmin, requireTeacher } from "./auth/guard";
import type { TeacherSession } from "./auth/session";

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(data, { status, headers });
}

export type AdminHandlerContext = { session: TeacherSession };

export async function withAdmin(
  request: Request,
  handler: (context: AdminHandlerContext) => Promise<Response>,
  options: { mutation?: boolean } = {},
): Promise<Response> {
  try {
    const session = await requireTeacher(request);
    if (options.mutation) {
      assertSameOrigin(request);
    }
    return await handler({ session });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status, headers: response.headers });
  }
}

export async function withPublic(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status, headers: response.headers });
  }
}

export async function withSuperAdmin(
  request: Request,
  handler: (context: AdminHandlerContext) => Promise<Response>,
  options: { mutation?: boolean } = {},
): Promise<Response> {
  try {
    const session = await requireSuperAdmin(request);
    if (options.mutation) {
      assertSameOrigin(request);
    }
    return await handler({ session });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status, headers: response.headers });
  }
}
