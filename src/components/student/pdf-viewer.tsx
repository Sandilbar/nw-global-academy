"use client";
import { useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export default function PdfViewer({ url }: { url: string }) {
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [width, setWidth] = useState(0);
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-paper" ref={(el) => { if (el && !width) setWidth(el.clientWidth); }}>
      <div className="flex items-center justify-between gap-2 border-b border-line bg-white px-3 py-2 text-sm">
        <div className="flex items-center gap-1">
          <button className="grid size-9 place-items-center rounded-lg hover:bg-sky-50 disabled:opacity-40" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Halaman sebelumnya"><ChevronLeft className="size-4" /></button>
          <span className="tabular-nums">{page} / {pages || "–"}</span>
          <button className="grid size-9 place-items-center rounded-lg hover:bg-sky-50 disabled:opacity-40" onClick={() => setPage((p) => p + 1)} disabled={page >= pages} aria-label="Halaman berikutnya"><ChevronRight className="size-4" /></button>
        </div>
        <div className="flex items-center gap-1">
          <button className="grid size-9 place-items-center rounded-lg hover:bg-sky-50" onClick={() => setScale((s) => Math.max(0.5, s - 0.25))} aria-label="Perkecil"><ZoomOut className="size-4" /></button>
          <span className="w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
          <button className="grid size-9 place-items-center rounded-lg hover:bg-sky-50" onClick={() => setScale((s) => Math.min(3, s + 0.25))} aria-label="Perbesar"><ZoomIn className="size-4" /></button>
        </div>
      </div>
      <div className="flex max-h-[80vh] justify-center overflow-auto p-3" onContextMenu={(e) => e.preventDefault()}>
        <Document file={url} onLoadSuccess={({ numPages }) => setPages(numPages)} loading={<p className="p-10 text-sm text-muted">Memuat PDF…</p>} error={<p className="p-10 text-sm text-danger-600">PDF gagal dimuat.</p>}>
          <Page pageNumber={page} width={width ? Math.min(width - 24, 900) : undefined} scale={scale} />
        </Document>
      </div>
    </div>
  );
}
