"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FolderTree } from "lucide-react";
import { FolderTreeView } from "@/components/FolderTreeView";
import type { FolderTreeNode } from "@/lib/folders";
import { cn } from "@/lib/utils";

interface MobileFolderPickerProps {
  tree: FolderTreeNode[];
  selectedId: string | null;
  onSelect: (folderId: string | null) => void;
  documentCounts?: Record<string, number>;
  rootLabel?: string;
  footer?: ReactNode;
  className?: string;
}

export function MobileFolderPicker({
  tree,
  selectedId,
  onSelect,
  documentCounts,
  rootLabel = "Gốc kho",
  footer,
  className,
}: MobileFolderPickerProps) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState({ top: 0, left: 0, width: 0, maxHeight: 400 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const updatePanel = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const anchor = btn.closest("[data-folder-picker-anchor]") ?? btn.parentElement;
    const card = anchor?.closest(".vb-card") ?? anchor;
    if (!card) return;

    const btnRect = btn.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const top = Math.round(btnRect.bottom + 4);
    const maxHeight = Math.max(200, Math.round(Math.min(420, cardRect.bottom - top - 8)));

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

  function handleSelect(folderId: string | null) {
    onSelect(folderId);
    setOpen(false);
  }

  return (
    <>
      <div className={cn("shrink-0 lg:hidden", className)}>
        <button
          ref={btnRef}
          type="button"
          className="vb-btn-icon"
          aria-expanded={open}
          aria-haspopup="tree"
          onClick={() => {
            setOpen((v) => !v);
            if (!open) requestAnimationFrame(updatePanel);
          }}
          title="Chọn thư mục"
          aria-label="Chọn thư mục"
        >
          <FolderTree className="size-4" aria-hidden />
        </button>
      </div>
      {open &&
        createPortal(
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 bg-black/20 lg:hidden"
              aria-label="Đóng cây thư mục"
              onClick={() => setOpen(false)}
            />
            <div
              className="fixed z-50 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 lg:hidden"
              style={{
                top: panel.top,
                left: panel.left,
                width: panel.width,
                maxHeight: panel.maxHeight,
              }}
              role="tree"
              aria-label="Cây thư mục"
            >
              <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Thư mục
                </p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {tree.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-slate-500">Chưa có thư mục con.</p>
                ) : (
                  <FolderTreeView
                    tree={tree}
                    selectedId={selectedId}
                    onSelect={handleSelect}
                    documentCounts={documentCounts}
                    rootLabel={rootLabel}
                  />
                )}
              </div>
              {footer && (
                <div className="shrink-0 border-t border-slate-200 p-2 dark:border-slate-700">
                  {footer}
                </div>
              )}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
