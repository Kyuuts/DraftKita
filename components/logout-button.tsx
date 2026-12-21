"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onLogout() {
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setLoading(false);
      toast.error("Gagal keluar. Coba lagi.");
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button variant="ghost" size="sm" className={className} onClick={onLogout} disabled={loading}>
      <LogOut strokeWidth={1.5} />
      {loading ? "Keluar..." : "Keluar"}
    </Button>
  );
}
