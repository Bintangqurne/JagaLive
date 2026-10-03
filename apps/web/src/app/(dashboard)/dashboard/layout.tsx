import { AppShell } from "@/components/layout/app-shell";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { PLACEHOLDER_CREATOR_NOTIFICATIONS } from "@/lib/demo-notifications";
import { getCreatorTeams, toShellUser } from "@/lib/shell";

export const metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireOnboardedCreator();
  const teams = await getCreatorTeams(user);

  return (
    <AppShell
      area="creator"
      user={toShellUser(user)}
      teams={teams}
      notifications={PLACEHOLDER_CREATOR_NOTIFICATIONS}
    >
      {children}
    </AppShell>
  );
}