"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

// Tombol aksi publish: dospem memberi rekomendasi, penulis approve & mulai submit.
export function PublishButton({
  articleId,
  action,
}: {
  articleId: string;
  action: "recommend_publish" | "approve_publish";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const isRecommend = action === "recommend_publish";

  async function onClick() {
    setLoading(true);
    try {
      const res = await fetch(`/api/articles/${articleId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;

      if (!res.ok) {
        toast.error(json?.error ?? "Gagal mengubah status artikel. Coba lagi.");
        return;
      }

      toast.success(
        isRecommend
          ? "Rekomendasi publish dikirim. Anda mendapat +20 poin."
          : "Rekomendasi disetujui. Artikel masuk tahap submit jurnal.",
      );
      router.refresh();
    } catch {
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={isRecommend ? "outline" : "default"}
      onClick={onClick}
      disabled={loading}
      className="w-full"
    >
      {loading ? (
        <Loader2 className="animate-spin" />
      ) : isRecommend ? (
        <Send strokeWidth={1.5} />
      ) : (
        <CheckCircle2 strokeWidth={1.5} />
      )}
      {isRecommend
        ? loading
          ? "Mengirim..."
          : "Rekomendasi Publish"
        : loading
          ? "Memproses..."
          : "Approve & Mulai Submit"}
    </Button>
  );
}
