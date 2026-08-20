"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, List } from "lucide-react";
import { DocumentViewer } from "@/components/DocumentViewer";
import { FolderTreeView } from "@/components/FolderTreeView";
import { MobileFolderPicker } from "@/components/MobileFolderPicker";
import { ShareLinkButton } from "@/components/ShareLinkButton";
import { countDocumentsByFolder, type FolderTreeNode } from "@/lib/folders";
import { cn, formatBytes } from "@/lib/utils";

export interface BrowserDocument {
  id: string;
  title: string;
  fileName: string | null;
  fileSize: number | null;
  folderId: string | null;
}

interface RepositoryBrowserProps {
  repoSlug: string;
  documents: BrowserDocument[];
  folderTree: FolderTreeNode[];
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
  const selected = doc.id === selectedId;

  function selectDoc(e: React.MouseEvent) {
    e.preventDefault();
    onSelect(doc.id);
  }

  return (
    <div
      className={cn(
        "group relative isolate min-w-0 max-w-full rounded-md border border-transparent p-3 transition",
        selected
          ? "z-30 border-blue-400 bg-blue-50 font-medium text-blue-950 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          : "hover:z-30 hover:border-blue-300 hover:bg-blue-50/60 dark:hover:border-slate-600 dark:hover:bg-slate-800/50",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-0.5">
        <a
          href={`/r/${repoSlug}?doc=${doc.id}`}
          onClick={selectDoc}
          aria-current={selected ? "true" : undefined}
          className="min-w-0 truncate text-sm font-medium"
          title={doc.title}
        >
          {doc.title}
        </a>
        <div className="relative z-40 hidden items-center gap-0.5 self-center lg:flex">
          <ShareLinkButton
            path={`/r/${repoSlug}?doc=${doc.id}`}
            name={doc.title}
            label={null}
          />
          <a
            href={`/api/documents/${doc.id}/download`}
            aria-label={`Tải ${doc.title} về máy`}
            className="vb-btn-icon"
            title="Tải về máy"
          >
            <Download className="size-4" aria-hidden />
          </a>
        </div>
        {meta && (
          <a
            href={`/r/${repoSlug}?doc=${doc.id}`}
            onClick={selectDoc}
            className="col-start-1 min-w-0 truncate text-xs text-slate-500"
            title={meta}
          >
            {meta}
          </a>
        )}
      </div>
    </div>
  );
}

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
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePanel);
    window.addEventListener("scroll", updatePanel, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePanel);
      window.removeEventListener("scroll", updatePanel, true);
    };
  }, [open, updatePanel]);

  const selected = documents.find((d) => d.id === selectedId);

  return (
    <>
      <div className="shrink-0 lg:hidden">
        <button
          ref={btnRef}
          type="button"
          className="vb-btn-icon"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            setOpen((v) => !v);
            if (!open) requestAnimationFrame(updatePanel);
          }}
          title={selected ? `Chọn tài liệu — ${selected.title}` : "Chọn tài liệu"}
          aria-label={selected ? `Chọn tài liệu — ${selected.title}` : "Chọn tài liệu"}
        >
          <List className="size-4" aria-hidden />
        </button>
      </div>
      {open &&
        createPortal(
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 bg-black/20 lg:hidden"
              aria-label="Đóng danh sách"
              onClick={() => setOpen(false)}
            />
            <div
              className="fixed z-50 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 lg:hidden"
              style={{
                top: panel.top,
                left: panel.left,
                width: panel.width,
                maxHeight: panel.maxHeight,
              }}
              role="listbox"
              aria-label="Danh sách tài liệu"
            >
              <div className="overflow-y-auto p-2" style={{ maxHeight: panel.maxHeight }}>
                {documents.length === 0 ? (
                  <p className="p-2 text-sm text-slate-500">Không có tài liệu trong thư mục này.</p>
                ) : (
                  documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      role="option"
                      aria-selected={doc.id === selectedId}
                      className={cn(
                        "block w-full rounded-md px-3 py-2 text-left text-sm",
                        doc.id === selectedId
                          ? "bg-blue-50 font-medium text-blue-900 dark:bg-slate-800 dark:text-slate-100 dark:ring-1 dark:ring-inset dark:ring-slate-600"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800",
                      )}
                      onClick={() => {
                        onSelect(doc.id);
                        setOpen(false);
                      }}
                    >
                      <span className="block truncate">{doc.title}</span>
                      {doc.fileName && (
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {doc.fileName}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

function SidebarContent({
  folderTree,
  folderId,
  onFolderSelect,
  visibleDocs,
  repoSlug,
  selectedId,
  onSelect,
  showFolderTree = true,
}: {
  folderTree: FolderTreeNode[];
  folderId: string | null;
  onFolderSelect: (id: string | null) => void;
  visibleDocs: BrowserDocument[];
  repoSlug: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  showFolderTree?: boolean;
}) {
  return (
    <div className="space-y-4">
      {showFolderTree && folderTree.length > 0 && (
        <div className="rounded-lg border border-amber-200/50 bg-gradient-to-b from-amber-50/80 to-amber-100/30 p-3 dark:border-slate-700 dark:from-slate-800/50 dark:to-slate-900/30">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Thư mục
          </p>
          <FolderTreeView
            tree={folderTree}
            selectedId={folderId}
            onSelect={onFolderSelect}
          />
        </div>
      )}
      <div className="space-y-2">
        {visibleDocs.length === 0 ? (
          <p className="text-xs text-slate-500">Không có tài liệu trong thư mục này.</p>
        ) : (
          visibleDocs.map((doc) => (
            <DocListItem
              key={doc.id}
              doc={doc}
              repoSlug={repoSlug}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function RepositoryBrowser({
  repoSlug,
  documents,
  folderTree,
  initialDocId,
}: RepositoryBrowserProps) {
  const initialDoc = initialDocId
    ? documents.find((d) => d.id === initialDocId)
    : null;
  const [folderId, setFolderId] = useState<string | null>(initialDoc?.folderId ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(initialDocId);

  const visibleDocs = documents.filter((d) => d.folderId === folderId);
  const selected = documents.find((d) => d.id === selectedId) ?? null;
  const documentCounts = useMemo(() => countDocumentsByFolder(documents), [documents]);
  function select(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (doc) setFolderId(doc.folderId);
    setSelectedId(id);
    syncUrl(id);
  }

  function selectFolder(id: string | null) {
    setFolderId(id);
    const inFolder = documents.filter((d) => d.folderId === id);
    if (selectedId && !inFolder.some((d) => d.id === selectedId)) {
      setSelectedId(null);
      syncUrl(null);
    }
  }

  return (
    <div className="min-w-0 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <aside
        className="vb-card hidden min-w-0 max-w-full lg:sticky lg:top-24 lg:block lg:w-[300px] lg:max-w-[300px] lg:shrink-0"
        aria-label="Danh sách tài liệu"
      >
        <div className="max-h-[calc(100vh-7rem)] overflow-y-auto overscroll-contain">
          <SidebarContent
            folderTree={folderTree}
            folderId={folderId}
            onFolderSelect={selectFolder}
            visibleDocs={visibleDocs}
            repoSlug={repoSlug}
            selectedId={selectedId}
            onSelect={select}
          />
        </div>
      </aside>

      {!selected && (
        <aside
          className="vb-card space-y-2 lg:hidden"
          aria-label="Danh sách tài liệu"
          data-folder-picker-anchor
        >
          {folderTree.length > 0 && (
            <div className="border-b border-slate-200 pb-3 dark:border-slate-700">
              <MobileFolderPicker
                tree={folderTree}
                selectedId={folderId}
                onSelect={selectFolder}
                documentCounts={documentCounts}
                rootLabel="Gốc kho"
              />
            </div>
          )}
          <SidebarContent
            folderTree={folderTree}
            folderId={folderId}
            onFolderSelect={selectFolder}
            visibleDocs={visibleDocs}
            repoSlug={repoSlug}
            selectedId={selectedId}
            onSelect={select}
            showFolderTree={false}
          />
        </aside>
      )}

      <section className="min-w-0">
        {selected ? (
          <DocumentViewer
            key={selected.id}
            documentId={selected.id}
            fileName={selected.fileName ?? "file"}
            header={
              <div className="flex min-w-0 w-full items-center justify-between gap-2">
                <div
                  className="flex min-w-0 flex-1 items-center gap-2"
                  data-folder-picker-anchor
                >
                  {folderTree.length > 0 && (
                    <MobileFolderPicker
                      tree={folderTree}
                      selectedId={folderId}
                      onSelect={selectFolder}
                      documentCounts={documentCounts}
                      rootLabel="Gốc kho"
                    />
                  )}
                  <MobileFileMenu
                    documents={visibleDocs}
                    selectedId={selectedId}
                    onSelect={select}
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`/api/documents/${selected.id}/download`}
                    aria-label="Tải tài liệu này về máy"
                    className="vb-btn-icon"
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
              </div>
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
