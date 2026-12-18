import { LogOut } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { ThemePresetSelector } from "@/components/theme-preset-selector";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";
import { requireCreator } from "@/lib/auth/dal";

export const metadata = { robots: { index: false, follow: false } };

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCreator();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-6 md:px-8">
        <Logo href="/onboarding" />
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground hidden text-sm sm:inline">{user.name}</span>
          <ThemePresetSelector compact className="border-input size-9 rounded-lg border" />
          <ThemeSwitch triggerVariant="outline" triggerClassName="size-9 scale-100 rounded-lg" />
          <form action={logout}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut />
              Keluar
            </Button>
          </form>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
