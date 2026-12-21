import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";

// Layout riwayat poin untuk penulis dan dospem.
export default async function PoinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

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
