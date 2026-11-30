import { withAdmin, json } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdmin(request, async ({ session }) =>
    json({
      ok: true,
      role: "teacher",
      user: { id: session.userId, username: session.username, isSuperAdmin: session.isSuperAdmin },
    }),
  );
}
