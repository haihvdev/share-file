"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { getExtension } from "@/lib/utils";

const PdfViewer = dynamic(() => import("./viewers/PdfViewer"), { ssr: false });

interface ViewCacheEntry {
  content: string | null;
  downloadUrl: string | null;
}

/** Cache kết quả xem theo documentId trong phiên (RAM, tự sạch khi đóng tab) */
const viewCache = new Map<string, ViewCacheEntry>();
const VIEW_CACHE_LIMIT = 8;

function cacheViewResult(id: string, entry: ViewCacheEntry) {
  viewCache.delete(id);
  viewCache.set(id, entry);
  while (viewCache.size > VIEW_CACHE_LIMIT) {
    const oldest = viewCache.keys().next().value as string;
    const evicted = viewCache.get(oldest);
    if (evicted?.downloadUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(evicted.downloadUrl);
    }
    viewCache.delete(oldest);
  }
}

interface DocumentViewerProps {
  documentId: string;
  fileName: string;
  mimeType?: string | null;
  /** Tiêu đề + hành động hiển thị phía trên, trong cùng khung xem */
  header?: ReactNode;
}

export function DocumentViewer({
  documentId,
  fileName,
  mimeType,
  header,
}: DocumentViewerProps) {
  const [content, setContent] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const ext = getExtension(fileName);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const cached = viewCache.get(documentId);
      if (cached) {
        setContent(cached.content);
        setDownloadUrl(cached.downloadUrl);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/documents/${documentId}/view`);
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Không thể tải tài liệu");
        }

        const contentType = res.headers.get("content-type") ?? "";
        let entry: ViewCacheEntry = { content: null, downloadUrl: null };

        if (contentType.includes("application/json")) {
          const data = await res.json();
          entry = { content: data.html ?? data.text ?? "", downloadUrl: data.downloadUrl ?? null };
        } else if (contentType.includes("application/pdf")) {
          entry = { content: null, downloadUrl: URL.createObjectURL(await res.blob()) };
        } else if (contentType.includes("text/plain")) {
          entry = { content: await res.text(), downloadUrl: null };
        } else {
          entry = { content: null, downloadUrl: URL.createObjectURL(await res.blob()) };
        }

        cacheViewResult(documentId, entry);
        if (!cancelled) {
          setContent(entry.content);
          setDownloadUrl(entry.downloadUrl);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Lỗi không xác định");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const headerRow = header ? (
    <div className="flex min-w-0 flex-nowrap items-center justify-between gap-2 overflow-hidden lg:hidden">
      {header}
    </div>
  ) : null;

  const headerRowBordered = header ? (
    <div className="mb-4 flex min-w-0 flex-nowrap items-center justify-between gap-2 overflow-hidden border-b border-slate-200 pb-3 dark:border-slate-700 lg:hidden">
      {header}
    </div>
  ) : null;

  if (loading) {
    return (
      <div className="doc-viewer vb-card flex min-h-[400px] min-w-0 items-center justify-center">
        <p className="text-slate-500 dark:text-slate-400">Đang tải tài liệu…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="vb-card border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
        {headerRowBordered}
        {error}
      </div>
    );
  }

  if (ext === "pdf" && downloadUrl) {
    return <PdfViewer url={downloadUrl} header={headerRow} />;
  }

  if (ext === "txt" && content !== null) {
    return (
      <div className="doc-viewer vb-card min-w-0">
        {headerRowBordered}
        <pre className="whitespace-pre-wrap break-words">{content}</pre>
      </div>
    );
  }

  if ((ext === "docx" || ext === "doc" || ext === "xlsx" || ext === "xls") && content) {
    return (
      <div className="doc-viewer vb-card min-w-0 prose prose-slate max-w-none overflow-x-auto dark:prose-invert">
        {headerRowBordered}
        <div dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    );
  }

  return (
    <div className="vb-card text-center">
      {headerRowBordered}
      <p className="text-slate-600 dark:text-slate-300">
        Không thể xem trước định dạng này ({mimeType ?? ext}).
      </p>
      {downloadUrl && (
        <a href={downloadUrl} download={fileName} className="vb-btn-primary mt-4 inline-flex">
          Tải xuống
        </a>
      )}
    </div>
  );
}
