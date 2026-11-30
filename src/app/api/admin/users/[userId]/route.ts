import { z } from "zod";
import { json, withSuperAdmin } from "@/server/http";
import { ValidationError } from "@/lib/errors";
import { deleteAccount, setAccountDisabled } from "@/server/services/account-administration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusSchema = z.object({ disabled: z.boolean() });
const deleteSchema = z.object({ confirm: z.literal(true) });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  return withSuperAdmin(
    request,
    async ({ session }) => {
      const { userId } = await context.params;
      const parsed = statusSchema.parse(await request.json());
      const user = await setAccountDisabled(session.userId, userId, parsed.disabled);
      return json({ user });
    },
    { mutation: true },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  return withSuperAdmin(
    request,
    async ({ session }) => {
      const { userId } = await context.params;
      const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) throw new ValidationError("Deletion requires explicit confirmation");
      const result = await deleteAccount(session.userId, userId);
      return json({ ok: true, ...result });
    },
    { mutation: true },
  );
}
