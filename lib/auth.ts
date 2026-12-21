import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserProfile, UserRole } from "@/types";

// Ambil user login + profil dari tabel users. Null jika belum login.
export async function getCurrentUser(): Promise<UserProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("users")
    .select("id, name, email, role, points, quota_limit, created_at")
    .eq("id", user.id)
    .single();

  return profile ?? null;
}

export async function requireUser(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(role: UserRole): Promise<UserProfile> {
  const user = await requireUser();
  if (user.role !== role) redirect("/dashboard");
  return user;
}
