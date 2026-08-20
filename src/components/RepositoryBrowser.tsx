"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, List } from "lucide-react";
import { DocumentViewer } from "@/components/DocumentViewer";
import { ShareLinkButton } from "@/components/ShareLinkButton";
import { cn, formatBytes } from "@/lib/utils";

export interface BrowserDocument {
  id: string;
  title: string;
  fileName: string | null;
  fileSize: number | null;
}

interface RepositoryBrowserProps {
  repoSlug: string;
  documents: BrowserDocument[];
  initialDocId: string | null;
}

function DocListItem({
  doc,
  repoSlug,
  selectedId,
  onSelect,
}: {
  doc: BrowserDocument;
  repoSlug: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const meta = doc.fileName
    ? `${doc.fileName}${doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}`
    : "";

  return (
    <a
      href={`/r/${repoSlug}?doc=${doc.id}`}
      onClick={(e) => {
        e.preventDefault();
        onSelect(doc.id);
      }}
      aria-current={doc.id === selectedId ? "true" : undefined}
      className={cn(
        "block min-w-0 max-w-full overflow-hidden rounded-md border border-transparent p-3 transition hover:border-blue-300 hover:bg-blue-50/60 dark:hover:bg-blue-500/10",
        doc.id === selectedId &&
          "border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-500/15",
      )}
    >
      <p className="truncate text-sm font-medium" title={doc.title}>{doc.title}</p>
      {meta && (
        <p className="mt-0.5 truncate text-xs text-slate-500" title={meta}>{meta}</p>
      )}
    </a>
  );
}

/** Mobile khi đã chọn file: panel neo dưới nút menu, rộng bằng khung xem bên dưới */
function MobileFileMenu({
  documents,
  selectedId,
  onSelect,
}: {
  documents: BrowserDocument[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState({ top: 0, left: 0, width: 0, maxHeight: 400 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const updatePanel = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const section = btn.closest("section");
    const card =
      section?.querySelector(".doc-viewer") ?? section?.querySelector(".vb-card");
    if (!card) return;

    const btnRect = btn.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const top = Math.round(btnRect.bottom + 4);
    const maxHeight = Math.max(160, Math.round(cardRect.bottom - top - 8));

    setPanel({
      top,
      left: Math.round(cardRect.left),
      width: Math.round(cardRect.width),
      maxHeight,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePanel();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onResize = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", updatePanel, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", updatePanel, true);
    };
  }, [open, updatePanel]);

  function toggle() {
    if (!open) updatePanel();
    setOpen((o) => !o);
  }

  return (
    <>
      <div className="lg:hidden">
        <button
          ref={btnRef}
          type="button"
          onClick={toggle}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Danh sách tài liệu"
          title="Danh sách tài liệu"
          className="vb-btn-secondary shrink-0"
        >
          <List className="size-4" aria-hidden />
        </button>
      </div>

      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} aria-hidden />
            <div
              role="listbox"
              aria-label="Danh sách tài liệu"
              style={{
                top: panel.top,
                left: panel.left,
                width: panel.width,
                maxHeight: panel.maxHeight,
              }}
              className="fixed z-50 flex flex-col overflow-hidden rounded-b-lg border border-t-0 border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {documents.map((doc) => {
                  const meta = doc.fileName
                    ? `${doc.fileName}${doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}`
                    : "";
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="option"
                      aria-selected={doc.id === selectedId}
                      onClick={() => {
                        onSelect(doc.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "block w-full min-w-0 max-w-full overflow-hidden rounded-md border border-transparent p-3 text-left transition",
                        "hover:border-blue-300 hover:bg-blue-50/60 dark:hover:bg-blue-500/10",
                        doc.id === selectedId &&
                          "border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-500/15",
                      )}
                    >
                      <p
                        className="truncate text-sm font-medium text-slate-900 dark:text-white"
                        title={doc.title}
                      >
                        {doc.title}
                      </p>
                      {meta && (
                        <p
                          className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400"
                          title={meta}
                        >
                          {meta}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

export function RepositoryBrowser({ repoSlug, documents, initialDocId }: RepositoryBrowserProps) {
  const [selectedId, setSelectedId] = useState<string | null>(initialDocId);
  const selected = documents.find((d) => d.id === selectedId) ?? null;

  function select(id: string) {
    setSelectedId(id);
    syncUrl(id);
  }

  return (
    <div className="min-w-0 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <aside
        className="vb-card hidden min-w-0 max-w-full overflow-hidden lg:sticky lg:top-24 lg:block lg:w-[300px] lg:max-w-[300px] lg:shrink-0 lg:max-h-[calc(100vh-7rem)] lg:overflow-x-hidden lg:overflow-y-auto"
        aria-label="Danh sách tài liệu"
      >
        <div className="space-y-2">
          {documents.map((doc) => (
            <DocListItem
              key={doc.id}
              doc={doc}
              repoSlug={repoSlug}
              selectedId={selectedId}
              onSelect={select}
            />
          ))}
        </div>
      </aside>

      {!selected && (
        <aside className="vb-card space-y-2 lg:hidden" aria-label="Danh sách tài liệu">
          {documents.map((doc) => (
            <DocListItem
              key={doc.id}
              doc={doc}
              repoSlug={repoSlug}
              selectedId={selectedId}
              onSelect={select}
            />
          ))}
        </aside>
      )}

      <section className="min-w-0">
        {selected ? (
          <DocumentViewer
            key={selected.id}
            documentId={selected.id}
            fileName={selected.fileName ?? "file"}
            header={
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <MobileFileMenu documents={documents} selectedId={selectedId} onSelect={select} />
                  <h2 className="min-w-0 truncate text-lg font-semibold" title={selected.title}>
                    {selected.title}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`/api/documents/${selected.id}/download`}
                    aria-label="Tải tài liệu này về máy"
                    className="vb-btn-primary"
                    title="Tải tài liệu này về máy"
                  >
                    <Download className="size-4" aria-hidden />
                  </a>
                  <ShareLinkButton
                    path={`/r/${repoSlug}?doc=${selected.id}`}
                    name={selected.title}
                    label={null}
                  />
                </div>
              </>
            }
          />
        ) : (
          <div className="vb-card hidden min-h-[300px] items-center justify-center lg:flex">
            <p className="text-sm text-slate-500">Chọn tài liệu để xem nội dung.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function syncUrl(docId: string | null) {
  const url = new URL(window.location.href);
  if (docId) url.searchParams.set("doc", docId);
  else url.searchParams.delete("doc");
  window.history.replaceState(null, "", url);
}
