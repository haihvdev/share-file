"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function PdfViewer({ url, header }: { url: string; header?: ReactNode }) {
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setContainerWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pageWidth =
    containerWidth != null ? Math.max(200, containerWidth - 24) : undefined;

  return (
    <div className="doc-viewer vb-card min-w-0">
      {header}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Trang {page} / {numPages || "…"}
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="vb-btn-secondary disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={page >= numPages}
            onClick={() => setPage((p) => Math.min(numPages, p + 1))}
            className="vb-btn-secondary disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        className="min-h-[min(400px,50vh)] max-h-[calc(100vh-14rem)] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex justify-center">
          <Document
            file={url}
            onLoadSuccess={({ numPages: n }) => {
              setNumPages(n);
              setPage((p) => (p > n ? 1 : p));
            }}
            loading={<p className="p-8 text-center text-slate-500">Đang tải PDF…</p>}
            error={<p className="p-8 text-center text-red-600">Không hiển thị được PDF.</p>}
          >
            <Page
              pageNumber={page}
              width={pageWidth}
              className="shadow-sm"
            />
          </Document>
        </div>
      </div>
    </div>
  );
}
