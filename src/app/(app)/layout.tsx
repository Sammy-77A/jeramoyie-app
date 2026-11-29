import { requireMember } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { voteQueueCount } from "@/lib/services/loans";
import { unreadNotificationCount } from "@/lib/services/notifications";
import { readTheme } from "@/lib/theme-server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  // Badge only for members who can actually vote; never blocks rendering.
  const [voteCount, unreadCount, theme] = await Promise.all([
    member.paid ? voteQueueCount(member).catch(() => 0) : 0,
    unreadNotificationCount(member.id).catch(() => 0),
    readTheme(),
  ]);

  return (
    <AppShell
      member={{ name: member.name, role: member.role, isAdmin: member.isAdmin }}
      voteCount={voteCount}
      unreadCount={unreadCount}
      theme={theme}
    >
      {children}
    </AppShell>
  );
}
