// Aturan file upload. Dipakai form (client) dan API (server).
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx"] as const;
export const FILE_ACCEPT = ".pdf,.doc,.docx";

export function getExtension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function isAllowedFile(file: { name: string; size: number }) {
  return (
    file.size > 0 &&
    file.size <= MAX_FILE_SIZE &&
    (ALLOWED_EXTENSIONS as readonly string[]).includes(getExtension(file.name))
  );
}

// Ukuran file untuk tampilan, misal "1.2 MB".
export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Tipe MIME ditentukan server dari ekstensi, bukan dari input browser.
const EXTENSION_MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function contentTypeFor(name: string) {
  return EXTENSION_MIME[getExtension(name)] ?? "application/octet-stream";
}

// Tanda tangan awal file (magic bytes). Cek isi file, bukan hanya ekstensi.
const SIGNATURES: Record<string, number[][]> = {
  pdf: [[0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  doc: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]], // OLE (DOC)
  docx: [[0x50, 0x4b, 0x03, 0x04]], // ZIP (DOCX)
};

// True bila byte awal file sesuai format ekstensinya.
export function isValidFileSignature(bytes: Uint8Array, name: string) {
  const sigs = SIGNATURES[getExtension(name)];
  if (!sigs) return false;
  return sigs.some((sig) => sig.every((b, i) => bytes[i] === b));
}

// Bersihkan nama file agar aman untuk path storage.
export function sanitizeFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const clean = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "file";
}
