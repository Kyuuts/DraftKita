"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { GraduationCap, Loader2, PenLine } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerSchema, type RegisterInput } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ROLES = [
  { value: "penulis", label: "Penulis", desc: "Mengajukan artikel dan ikut bimbingan.", icon: PenLine },
  { value: "dospem", label: "Dospem", desc: "Menerima pengajuan dan memberi feedback.", icon: GraduationCap },
] as const;

export function RegisterForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"penulis" | "dospem">("penulis");
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "penulis" },
  });

  async function onSubmit(values: RegisterInput) {
    setLoading(true);
    try {
      // Akun dibuat di server (langsung aktif), jadi tidak butuh email konfirmasi.
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast.error(data.error ?? "Gagal mendaftar. Coba lagi.");
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        toast.success("Akun berhasil dibuat. Silakan masuk.");
        router.replace("/login");
        return;
      }

      toast.success("Akun berhasil dibuat.");
      router.replace("/dashboard");
      router.refresh();
    } catch {
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-medium tracking-tight">Daftar</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Buat akun DraftKita dan pilih peran Anda.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nama</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Nama lengkap"
            aria-invalid={!!errors.name}
            {...register("name")}
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          )}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Peran</legend>
          <div className="grid grid-cols-2 gap-2">
            {ROLES.map((r) => {
              const Icon = r.icon;
              const active = role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRole(r.value);
                    setValue("role", r.value, { shouldValidate: true });
                  }}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" strokeWidth={1.5} />
                  <span className="text-sm font-medium">{r.label}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{r.desc}</span>
                </button>
              );
            })}
          </div>
          <input type="hidden" {...register("role")} />
          {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
        </fieldset>

        <Button type="submit" size="lg" className="mt-2 w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          {loading ? "Memproses..." : "Daftar"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
