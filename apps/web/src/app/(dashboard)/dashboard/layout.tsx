import { AppShell } from "@/components/layout/app-shell";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getHeaderNotifications } from "@/lib/notifications";
import { getCreatorTeams, toShellUser } from "@/lib/shell";

export const metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireOnboardedCreator();
  const [teams, notifications] = await Promise.all([getCreatorTeams(user), getHeaderNotifications(user)]);

  return (
    <AppShell area="creator" user={toShellUser(user)} teams={teams} notifications={notifications}>
      {children}
    </AppShell>
  );
}