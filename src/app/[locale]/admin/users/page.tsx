import { notFound } from "next/navigation";
import { AccountAdmin } from "@/components/admin/account-admin";
import { requireSuperAdmin } from "@/server/auth/guard";
import { listAccounts } from "@/server/services/account-administration";
import { listRegistrationInvites } from "@/server/services/registration-invites";
import { getRegistrationSettings } from "@/server/services/registration-settings";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  try {
    await requireSuperAdmin();
  } catch {
    notFound();
  }
  const [users, settings, invites] = await Promise.all([
    listAccounts(),
    getRegistrationSettings(),
    listRegistrationInvites(),
  ]);

  return (
    <AccountAdmin
      initialUsers={users}
      initialRegistrationEnabled={settings.registrationEnabled}
      initialInvites={invites}
    />
  );
}
