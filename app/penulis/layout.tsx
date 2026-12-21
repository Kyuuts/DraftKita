import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export default async function PenulisLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("penulis");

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
