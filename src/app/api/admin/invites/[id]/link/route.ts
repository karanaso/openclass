import { json, withSuperAdmin } from "@/server/http";
import { getRegistrationInviteLink } from "@/server/services/registration-invites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return withSuperAdmin(request, async () => {
    const { id } = await context.params;
    return json(await getRegistrationInviteLink(id, undefined, new URL(request.url).origin));
  });
}
