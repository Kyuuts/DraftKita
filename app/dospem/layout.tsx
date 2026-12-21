import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export default async function DospemLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("dospem");

  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        points: user.points,
      }}
    >
      {children}
    </AppShell>
  );
}
