"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function PdfViewer({ url, header }: { url: string; header?: ReactNode }) {
  const [numPages, setNumPages] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = Math.floor(el.clientWidth);
        setContainerWidth((prev) => (prev === next ? prev : next));
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const pageWidth =
    containerWidth != null ? Math.max(200, containerWidth - 16) : undefined;

  return (
    <div className="doc-viewer vb-card relative z-0 isolate min-w-0 overflow-hidden !p-0">
      {header && <div className="px-3 py-2 lg:hidden">{header}</div>}
      <div
        ref={containerRef}
        className="max-h-[calc(100vh-11rem)] overflow-y-auto bg-slate-50 p-2 dark:bg-slate-900"
      >
        <Document
          file={url}
          onLoadSuccess={({ numPages: n }) => setNumPages(n)}
          loading={<p className="py-8 text-center text-sm text-slate-500">Đang tải PDF…</p>}
          error={<p className="py-8 text-center text-sm text-red-600">Không hiển thị được PDF.</p>}
        >
          <div className="flex flex-col items-center gap-1">
            {Array.from({ length: numPages }, (_, i) => (
              <Page
                key={`page_${i + 1}`}
                pageNumber={i + 1}
                width={pageWidth}
                className="shadow-sm"
              />
            ))}
          </div>
        </Document>
      </div>
    </div>
  );
}