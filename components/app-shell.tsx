"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Coins, LayoutDashboard, Menu, PlusCircle, Search } from "lucide-react";
import { BackToTop } from "@/components/back-to-top";
import { Brand } from "@/components/brand";
import { LogoutButton } from "@/components/logout-button";
import { PointBadge } from "@/components/point-badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface ShellUser {
  name: string;
  email: string;
  role: UserRole;
  points: number;
}

const NAV: Record<UserRole, { href: string; label: string; icon: typeof LayoutDashboard }[]> = {
  penulis: [
    { href: "/penulis/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/penulis/dosen", label: "Cari Dospem", icon: Search },
    { href: "/penulis/pengajuan/baru", label: "Ajukan Artikel", icon: PlusCircle },
    { href: "/poin", label: "Riwayat Poin", icon: Coins },
  ],
  dospem: [
    { href: "/dospem/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/poin", label: "Riwayat Poin", icon: Coins },
  ],
};

const ROLE_LABEL: Record<UserRole, string> = {
  penulis: "Penulis",
  dospem: "Dospem",
};

function SidebarContent({ user, onNavigate }: { user: ShellUser; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Brand href="/dashboard" onClick={onNavigate} />
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-3 pt-2">
        {NAV[user.role].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground ring-1 ring-sidebar-border"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.5} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border px-5 py-4">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</span>
          <PointBadge points={user.points} />
        </div>
        <LogoutButton className="mt-3 w-full justify-start" />
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar md:block">
        <SidebarContent user={user} />
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-sidebar px-4 md:hidden">
        <Brand href="/dashboard" />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Buka menu" />}>
            <Menu strokeWidth={1.5} />
          </SheetTrigger>
          <SheetContent side="left" className="w-64 bg-sidebar p-0 sm:max-w-xs">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu navigasi</SheetTitle>
            </SheetHeader>
            <SidebarContent user={user} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>

      <div className="md:pl-60">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 lg:px-10">{children}</div>
      </div>

      <BackToTop />
    </div>
  );
}
