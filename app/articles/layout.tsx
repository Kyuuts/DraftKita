import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";

// Layout ruang bimbingan bersama untuk penulis dan dospem.
export default async function ArticlesLayout({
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
