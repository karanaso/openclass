import { json, withSuperAdmin } from "@/server/http";
import {
  createRegistrationInvite,
  listRegistrationInvites,
} from "@/server/services/registration-invites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withSuperAdmin(request, async () => json({ invites: await listRegistrationInvites() }));
}

export async function POST(request: Request) {
  return withSuperAdmin(
    request,
    async ({ session }) => {
      const created = await createRegistrationInvite(session.userId, undefined, new URL(request.url).origin);
      return json(created, 201);
    },
    { mutation: true },
  );
}
