import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/brand";
import { StatusBadge } from "@/components/status-badge";
import { StatusProgressBar } from "@/components/status-progress-bar";
import { buttonVariants } from "@/components/ui/button";

// Data contoh untuk pratinjau ruang bimbingan di halaman depan.
const PREVIEW_ENTRIES = [
  {
    label: "Draft V2",
    actor: "Penulis",
    date: "18 Nov 2026",
    note: "Menambah analisis regresi dan merapikan abstrak.",
  },
  {
    label: "Feedback V2",
    actor: "Dospem",
    date: "20 Nov 2026",
    note: "Perkuat argumen di bab 3, tambahkan empat referensi terbaru.",
  },
];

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

      <main className="mx-auto grid w-full max-w-6xl gap-12 px-6 pt-10 pb-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16 lg:pt-20 lg:pb-24">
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

        <section aria-label="Contoh ruang bimbingan">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(28,26,22,0.05)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] leading-snug font-medium">
                  Pengaruh Literasi Digital terhadap Minat Baca Mahasiswa
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Penulis: Nadia Puspita · Dospem: Dr. Ratna Wulandari
                </p>
              </div>
              <StatusBadge status="REVISION_NEEDED" />
            </div>

            <StatusProgressBar status="REVISION_NEEDED" className="mt-6" />

            <ol className="mt-6 border-t border-border pt-5">
              {PREVIEW_ENTRIES.map((entry, index) => (
                <li
                  key={entry.label}
                  className={
                    index === 0
                      ? "flex gap-4 pb-4"
                      : "flex gap-4 border-t border-border pt-4"
                  }
                >
                  <span className="w-20 shrink-0 font-mono text-xs leading-5 text-muted-foreground">
                    {entry.date}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {entry.label}{" "}
                      <span className="font-normal text-muted-foreground">· {entry.actor}</span>
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {entry.note}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span>
                Bank referensi <span className="font-mono text-foreground">8</span>
              </span>
              <span>
                Draft terakhir <span className="font-mono text-foreground">V2</span>
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-6 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">DraftKita</span>
        <span>Ruang bimbingan artikel ilmiah</span>
      </footer>
    </div>
  );
}
