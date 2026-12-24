"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import type { ArticleStatus } from "@/types";

export interface ArticleRow {
  id: string;
  title: string | null;
  status: ArticleStatus;
  updated_at: string;
  published_at?: string | null;
  author?: { name: string } | null;
  supervisor?: { name: string } | null;
}

const LIMIT = 5;

// Daftar artikel dengan batas baris awal. Tombol "Lihat semua" membuka sisanya.
export function LimitedArticleList({
  articles,
  hrefBase,
  metaField,
  metaLabel,
  dateLabel,
  dateField = "updated_at",
  emptyTitle,
  emptyMessage,
}: {
  articles: ArticleRow[];
  hrefBase: string;
  metaField: "author" | "supervisor";
  metaLabel: string;
  dateLabel: string;
  dateField?: "updated_at" | "published_at";
  emptyTitle: string;
  emptyMessage: string;
}) {
  const [showAll, setShowAll] = useState(false);

  if (articles.length === 0) {
    return (
      <div className="px-5 py-10">
        <p className="text-sm font-medium">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  const hasMore = articles.length > LIMIT;
  const visible = showAll ? articles : articles.slice(0, LIMIT);

  return (
    <>
      <ul className="divide-y divide-border">
        {visible.map((a) => {
          const person =
            metaField === "author" ? a.author?.name : a.supervisor?.name;
          const dateValue =
            dateField === "published_at"
              ? (a.published_at ?? a.updated_at)
              : a.updated_at;

          return (
            <li
              key={a.id}
              className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <Link
                  href={`${hrefBase}/${a.id}`}
                  className="font-medium leading-snug underline-offset-4 hover:text-primary hover:underline"
                >
                  {a.title ?? "Judul belum ditentukan"}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>
                    {metaLabel}: {person ?? "-"}
                  </span>
                  <span aria-hidden>·</span>
                  <span>
                    {dateLabel} <span className="font-mono">{formatDate(dateValue)}</span>
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <StatusBadge status={a.status} />
                <Link
                  href={`${hrefBase}/${a.id}`}
                  aria-label={`Buka ${a.title ?? "artikel"}`}
                  className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ArrowUpRight className="size-4" strokeWidth={1.5} />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {hasMore ? (
        <div className="flex justify-center border-t border-border px-5 py-3">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {showAll ? "Tampilkan lebih sedikit" : `Lihat semua (${articles.length})`}
          </button>
        </div>
      ) : null}
    </>
  );
}
