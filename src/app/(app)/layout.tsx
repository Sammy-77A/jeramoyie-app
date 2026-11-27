import { requireMember } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { voteQueueCount } from "@/lib/services/loans";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  // Badge only for members who can actually vote; never blocks rendering.
  const voteCount = member.paid ? await voteQueueCount(member).catch(() => 0) : 0;

  return (
    <AppShell
      member={{ name: member.name, role: member.role, isAdmin: member.isAdmin }}
      voteCount={voteCount}
    >
      {children}
    </AppShell>
  );
}
