import { Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PublishButton } from "@/components/publish-button";
import { PublishProgressForm } from "@/components/publish-progress-form";
import { SUBSTATUS_LABEL } from "@/lib/status";
import type { ArticleStatus, PublishSubstatus } from "@/types";

// Isi tab "Progres Publish": ringkasan target jurnal + aksi/form sesuai peran.
export function PublishPanel({
  articleId,
  status,
  journalTarget,
  substatus,
  doiLink,
  isAuthor,
}: {
  articleId: string;
  status: ArticleStatus;
  journalTarget: string | null;
  substatus: PublishSubstatus | null;
  doiLink: string | null;
  isAuthor: boolean;
}) {
  const inStage =
    status === "READY_TO_PUBLISH" || status === "SUBMITTED" || status === "PUBLISHED";

  if (!inStage) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <Send className="size-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium">Belum masuk tahap submit jurnal</p>
          <p className="text-sm text-muted-foreground">
            Form progres jurnal aktif setelah dospem memberi rekomendasi publish.
          </p>
        </CardContent>
      </Card>
    );
  }

  const showApprove = status === "READY_TO_PUBLISH" && isAuthor;
  const showForm = status === "SUBMITTED" && isAuthor;

  return (
    /* Di HP: form/aksi di atas ringkasan. Di laptop: ringkasan kiri, form/aksi kanan. */
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      {showApprove && (
        <Card className="lg:col-start-2 lg:row-start-1 lg:self-start">
          <CardHeader>
            <CardTitle>Setujui &amp; Mulai Submit</CardTitle>
            <CardDescription>
              Setujui rekomendasi dospem untuk membuka form progres jurnal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublishButton articleId={articleId} action="approve_publish" />
          </CardContent>
        </Card>
      )}

      {showForm && (
        <Card className="lg:col-start-2 lg:row-start-1 lg:self-start">
          <CardHeader>
            <CardTitle>Perbarui Progres</CardTitle>
            <CardDescription>
              Simpan sub-status jurnal dan bukti link/DOI/LoA.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublishProgressForm
              articleId={articleId}
              defaultJournal={journalTarget}
              defaultSubstatus={substatus}
              defaultLink={doiLink}
            />
          </CardContent>
        </Card>
      )}

      <Card className="lg:col-start-1 lg:row-start-1">
        <CardHeader>
          <CardTitle>Status Publikasi</CardTitle>
          <CardDescription>Target jurnal dan progres submit artikel ini.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="flex flex-col gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Jurnal target</dt>
              <dd className="mt-1 font-medium">
                {journalTarget ?? "Belum diisi"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Sub-status</dt>
              <dd className="mt-1 font-medium">
                {status === "READY_TO_PUBLISH"
                  ? "Belum mulai submit"
                  : substatus
                    ? SUBSTATUS_LABEL[substatus]
                    : "Belum diisi"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Link / DOI / LoA</dt>
              <dd className="mt-1 font-medium">
                {doiLink ? (
                  <a
                    href={doiLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-primary hover:underline"
                  >
                    {doiLink}
                  </a>
                ) : (
                  "Belum diisi"
                )}
              </dd>
            </div>
          </dl>

          {status === "READY_TO_PUBLISH" && !isAuthor && (
            <p className="text-sm text-muted-foreground">
              Menunggu penulis menyetujui rekomendasi dan mulai submit.
            </p>
          )}
          {status === "SUBMITTED" && !isAuthor && (
            <p className="text-sm text-muted-foreground">
              Penulis sedang memproses submit ke jurnal. Progres akan tampil di sini.
            </p>
          )}
          {status === "PUBLISHED" && (
            <p className="text-sm text-muted-foreground">
              Artikel sudah terbit. Status final dan tidak bisa diubah.
            </p>
          )}
          {status === "SUBMITTED" && isAuthor && (
            <p className="text-sm text-muted-foreground">
              Perbarui sub-status setiap ada perkembangan. Pilih Terbit setelah artikel
              resmi terbit dan link valid diisi.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
