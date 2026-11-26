import { requireMember } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  return (
    <AppShell member={{ name: member.name, role: member.role, isAdmin: member.isAdmin }}>
      {children}
    </AppShell>
  );
}
