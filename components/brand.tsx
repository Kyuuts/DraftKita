import Link from "next/link";
import { cn } from "@/lib/utils";

// Tanda merek datar: satu lembar naskah berlipat dengan dua baris tinta.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className={cn("size-5 shrink-0", className)}
      fill="none"
    >
      <path
        d="M4.5 2.5h7l4 4v11h-11v-15Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M11.5 2.5v4h4" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7.5 10.5h5M7.5 13.5h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// Wordmark produk: tanda + nama, tanpa kotak atau gradasi.
export function Brand({
  href = "/",
  className,
  onClick,
}: {
  href?: string;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground",
        className,
      )}
    >
      <BrandMark className="text-primary" />
      DraftKita
    </Link>
  );
}
