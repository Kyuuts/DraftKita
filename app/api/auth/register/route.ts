import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validators";

// POST /api/auth/register: buat akun baru langsung aktif (tanpa email konfirmasi).
// Profil di public.users dibuat oleh trigger handle_new_user dari metadata.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 },
      );
    }

    const { name, email, password, role } = parsed.data;
    const admin = createAdminClient();

    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("registered")) {
        return NextResponse.json(
          { error: "Email sudah terdaftar. Silakan masuk." },
          { status: 409 },
        );
      }
      if (msg.includes("invalid") && msg.includes("email")) {
        return NextResponse.json(
          { error: "Email tidak valid. Gunakan alamat email yang benar." },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: "Gagal mendaftar. Coba lagi." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}
