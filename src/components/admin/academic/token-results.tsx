"use client";
import { Download, KeyRound, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { csvDateTime, downloadCsv, toCsv } from "./csv";

/** Raw token data returned ONCE by the generate/regenerate Server Actions (never re-readable). */
export type IssuedTokenView = {
  tokenId: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  program: string | null;
  level: string | null;
  className: string | null;
  token: string;
  expiresAt: string | null;
  batch: string | null;
};

export function tokensCsv(tokens: IssuedTokenView[]) {
  return toCsv(
    ["Kode Siswa", "Nama Siswa", "Program", "Level", "Kelas", "Token Aktivasi", "Berlaku Sampai (WITA)", "Batch"],
    tokens.map((t) => [t.studentCode, t.fullName, t.program ?? "", t.level ?? "", t.className ?? "", t.token, t.expiresAt ? csvDateTime(t.expiresAt) : "Tanpa batas", t.batch ?? ""]),
  );
}

export function TokenResultDialog({
  open,
  onClose,
  tokens,
  skipped = 0,
}: {
  open: boolean;
  onClose: () => void;
  tokens: IssuedTokenView[];
  skipped?: number;
}) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const all = tokens.map((t) => `${t.studentCode} · ${t.fullName}: ${t.token}`).join("\n");
  return (
    <Dialog open={open} onClose={onClose} title={`${tokens.length} token aktivasi dibuat`} size="xl">
      <div className="flex gap-3 rounded-lg border border-warning-600/30 bg-warning-50 p-3 text-sm text-warning-600">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          Token hanya ditampilkan <strong>sekali</strong>. Salin atau unduh CSV sekarang, lalu bagikan ke siswa/orang tua melalui jalur yang aman. Sistem hanya menyimpan hash token
          sehingga token ini tidak bisa dilihat lagi.
          {skipped > 0 && ` ${skipped} siswa dilewati karena sudah memiliki akun atau token aktif.`}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadCsv(`token-aktivasi-${stamp}.csv`, tokensCsv(tokens))}>
          <Download className="size-4" /> Unduh CSV
        </Button>
        {tokens.length > 1 && <CopyButton value={all} label="Salin semua" />}
      </div>
      <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
        {tokens.map((t) => (
          <li key={t.tokenId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium text-navy-900">
                {t.fullName} <span className="font-normal text-muted">· {t.studentCode}</span>
              </p>
              <p className="text-xs text-muted">
                {[t.program, t.level, t.className].filter(Boolean).join(" · ") || "Belum ada pendaftaran aktif"}
                {" · "}
                {t.expiresAt ? `berlaku s.d. ${formatDateTime(t.expiresAt)}` : "tanpa batas waktu"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <code className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-3 py-1.5 font-mono text-sm tracking-wider text-gold-300 select-all">
                <KeyRound className="size-3.5 text-gold-500" aria-hidden />
                {t.token}
              </code>
              <CopyButton value={t.token} compact label={`Salin token ${t.fullName}`} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Selesai
        </Button>
      </div>
    </Dialog>
  );
}
