import { AppShell } from "@/components/layout/app-shell";
import { requireAdmin } from "@/lib/auth/dal";
import { getHeaderNotifications } from "@/lib/notifications";
import { toShellUser } from "@/lib/shell";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <AppShell
      area="admin"
      user={toShellUser(user)}
      teams={[{ name: "JagaLive Admin", plan: "Panel Admin" }]}
      notifications={await getHeaderNotifications(user)}
    >
      {children}
    </AppShell>
  );
}