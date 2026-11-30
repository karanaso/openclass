import { z } from "zod";
import { json, withSuperAdmin } from "@/server/http";
import { getRegistrationSettings, setRegistrationEnabled } from "@/server/services/registration-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({ enabled: z.boolean() });

export async function GET(request: Request) {
  return withSuperAdmin(request, async () => {
    const settings = await getRegistrationSettings();
    return json({ enabled: settings.registrationEnabled });
  });
}

export async function PATCH(request: Request) {
  return withSuperAdmin(
    request,
    async () => {
      const parsed = updateSchema.parse(await request.json());
      const settings = await setRegistrationEnabled(parsed.enabled);
      return json({ enabled: settings.registrationEnabled });
    },
    { mutation: true },
  );
}
