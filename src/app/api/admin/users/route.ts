import { json, withSuperAdmin } from "@/server/http";
import { listAccounts } from "@/server/services/account-administration";
import { getRegistrationSettings } from "@/server/services/registration-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withSuperAdmin(request, async () => {
    const [users, settings] = await Promise.all([listAccounts(), getRegistrationSettings()]);
    return json({ users, registrationEnabled: settings.registrationEnabled });
  });
}
