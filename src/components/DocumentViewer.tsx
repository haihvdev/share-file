"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { getExtension } from "@/lib/utils";

const PdfViewer = dynamic(() => import("./viewers/PdfViewer"), { ssr: false });

interface DocumentViewerProps {
  documentId: string;
  fileName: string;
  mimeType?: string | null;
}

export function DocumentViewer({
  documentId,
  fileName,
  mimeType,
}: DocumentViewerProps) {
  const [content, setContent] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const ext = getExtension(fileName);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/documents/${documentId}/view`);
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Không thể tải tài liệu");
        }

        const contentType = res.headers.get("content-type") ?? "";

        if (contentType.includes("application/json")) {
          const data = await res.json();
          if (!cancelled) {
            setContent(data.html ?? data.text ?? "");
            setDownloadUrl(data.downloadUrl ?? null);
          }
        } else if (contentType.includes("application/pdf")) {
          const blob = await res.blob();
          if (!cancelled) {
            setDownloadUrl(URL.createObjectURL(blob));
          }
        } else if (contentType.includes("text/plain")) {
          const text = await res.text();
          if (!cancelled) setContent(text);
        } else {
          const blob = await res.blob();
          if (!cancelled) {
            setDownloadUrl(URL.createObjectURL(blob));
          }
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

  if (loading) {
    return (
      <div className="vb-card flex min-h-[400px] items-center justify-center">
        <p className="text-slate-500 dark:text-slate-400">Đang tải tài liệu…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="vb-card border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (ext === "pdf" && downloadUrl) {
    return <PdfViewer url={downloadUrl} />;
  }

  if (ext === "txt" && content !== null) {
    return (
      <div className="doc-viewer vb-card">
        <pre className="whitespace-pre-wrap break-words">{content}</pre>
      </div>
    );
  }

  if ((ext === "docx" || ext === "doc" || ext === "xlsx" || ext === "xls") && content) {
    return (
      <div
        className="doc-viewer vb-card prose prose-slate max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }

  return (
    <div className="vb-card text-center">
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
