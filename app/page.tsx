import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Brand />
        <nav className="flex items-center">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Masuk
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl px-6 pt-10 pb-16 lg:pt-20 lg:pb-24">
        <section>
          <h1 className="text-[32px] leading-[1.12] font-medium tracking-tight text-balance sm:text-[40px] lg:text-[44px]">
            Dari judul ke jurnal, satu ruang bimbingan.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            DraftKita mencatat draft, catatan revisi, referensi, dan progres submit
            jurnal antara penulis dan dosen pembimbing.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg" })}>
              Buat akun
              <ArrowRight />
            </Link>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-border pt-6 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Draft</dt>
              <dd className="mt-1">Berversi otomatis</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Revisi</dt>
              <dd className="mt-1">Satu alur catatan</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Submit</dt>
              <dd className="mt-1">Sampai terbit</dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-6 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">DraftKita</span>
        <span>Ruang bimbingan artikel ilmiah</span>
      </footer>
    </div>
  );
}
