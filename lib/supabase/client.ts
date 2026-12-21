import { createBrowserClient } from "@supabase/ssr";

// Supabase baru memakai "publishable key". Nama lama (anon key) tetap didukung.
export function createClient() {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key);
}
