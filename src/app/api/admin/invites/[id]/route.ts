import { json, withSuperAdmin } from "@/server/http";
import { revokeRegistrationInvite } from "@/server/services/registration-invites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return withSuperAdmin(
    request,
    async () => {
      const { id } = await context.params;
      const invite = await revokeRegistrationInvite(id);
      return json({ invite });
    },
    { mutation: true },
  );
}
