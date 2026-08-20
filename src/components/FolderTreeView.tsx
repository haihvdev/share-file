"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Folder, FolderOpen, Home } from "lucide-react";
import type { FolderTreeNode } from "@/lib/folders";
import { cn } from "@/lib/utils";

/** Màu nền theo cấp — sáng: vàng/cam explorer; tối: slate đồng bộ theme */
const DEPTH_BG = [
  "bg-amber-50/90 dark:bg-slate-900/40",
  "bg-amber-100/70 dark:bg-slate-800/50",
  "bg-amber-100/50 dark:bg-slate-800/40",
  "bg-amber-50/60 dark:bg-slate-800/30",
  "bg-transparent dark:bg-transparent",
] as const;

const SELECTED_BG =
  "bg-blue-100 ring-1 ring-inset ring-blue-300/80 font-medium text-blue-950 dark:bg-slate-800 dark:ring-slate-600/80 dark:text-slate-100";

const ROOT_IDLE =
  "border-amber-200/60 bg-amber-50/60 text-slate-700 hover:bg-amber-100/80 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:bg-slate-800/80";

interface FolderTreeViewProps {
  tree: FolderTreeNode[];
  selectedId: string | null;
  onSelect: (folderId: string | null) => void;
  className?: string;
  showRoot?: boolean;
  documentCounts?: Record<string, number>;
  rootLabel?: string;
}

function collectAncestorIds(
  folderId: string | null,
  tree: FolderTreeNode[],
): Set<string> {
  const ancestors = new Set<string>();
  if (!folderId) return ancestors;

  function walk(nodes: FolderTreeNode[], path: string[]): boolean {
    for (const node of nodes) {
      const nextPath = [...path, node.id];
      if (node.id === folderId) {
        for (const id of path) ancestors.add(id);
        return true;
      }
      if (node.children.length > 0 && walk(node.children, nextPath)) {
        return true;
      }
    }
    return false;
  }

  walk(tree, []);
  return ancestors;
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto shrink-0 rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-600 dark:bg-slate-700 dark:text-slate-300">
      {count}
    </span>
  );
}

function FolderNodeItem({
  node,
  depth,
  selectedId,
  onSelect,
  expandedIds,
  toggleExpand,
  documentCounts,
  isLast,
}: {
  node: FolderTreeNode;
  depth: number;
  selectedId: string | null;
  onSelect: (folderId: string) => void;
  expandedIds: Set<string>;
  toggleExpand: (id: string) => void;
  documentCounts?: Record<string, number>;
  isLast: boolean;
}) {
  const hasChildren = node.children.length > 0;
  const expanded = expandedIds.has(node.id);
  const selected = selectedId === node.id;
  const count = documentCounts?.[node.id] ?? 0;
  const depthBg = DEPTH_BG[Math.min(depth, DEPTH_BG.length - 1)];

  return (
    <div className="relative">
      {!isLast && (
        <span
          className="absolute left-[0.65rem] top-6 bottom-0 w-px bg-amber-300/50 dark:bg-slate-600/50"
          aria-hidden
        />
      )}
      <div className="flex items-stretch gap-0.5">
        <button
          type="button"
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-amber-100/80 dark:text-slate-400 dark:hover:bg-slate-700/80",
            !hasChildren && "invisible",
          )}
          aria-label={expanded ? "Thu gọn" : "Mở rộng"}
          onClick={(e) => {
            e.stopPropagation();
            toggleExpand(node.id);
          }}
        >
          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => onSelect(node.id)}
          className={cn(
            "mb-0.5 flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-transparent px-2 py-1.5 text-left text-sm transition",
            depthBg,
            selected ? SELECTED_BG : "text-slate-700 hover:bg-amber-100/60 dark:text-slate-200 dark:hover:bg-slate-800/70",
          )}
        >
          {expanded ? (
            <FolderOpen className="size-4 shrink-0 text-amber-700 dark:text-slate-400" />
          ) : (
            <Folder className="size-4 shrink-0 text-amber-700 dark:text-slate-400" />
          )}
          <span className="truncate">{node.name}</span>
          <CountBadge count={count} />
        </button>
      </div>
      {hasChildren && expanded && (
        <div className="ml-4 border-l border-amber-200/40 pl-1 dark:border-slate-700/60">
          {node.children.map((child, index) => (
            <FolderNodeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              expandedIds={expandedIds}
              toggleExpand={toggleExpand}
              documentCounts={documentCounts}
              isLast={index === node.children.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FolderTreeView({
  tree,
  selectedId,
  onSelect,
  className,
  showRoot = true,
  documentCounts,
  rootLabel = "Gốc kho",
}: FolderTreeViewProps) {
  const ancestorIds = useMemo(
    () => collectAncestorIds(selectedId, tree),
    [selectedId, tree],
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (ancestorIds.size === 0) return;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of ancestorIds) next.add(id);
      return next;
    });
  }, [ancestorIds]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const rootSelected = selectedId === null;
  const rootCount = documentCounts?.[""] ?? documentCounts?.root ?? 0;

  return (
    <div className={cn("space-y-0.5", className)} role="tree">
      {showRoot && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={cn(
            "mb-1 flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-sm transition",
            rootSelected ? SELECTED_BG : ROOT_IDLE,
          )}
        >
          <Home className="size-4 shrink-0 text-amber-700 dark:text-slate-400" />
          <span className="truncate">{rootLabel}</span>
          <CountBadge count={rootCount} />
        </button>
      )}
      {tree.map((node, index) => (
        <FolderNodeItem
          key={node.id}
          node={node}
          depth={0}
          selectedId={selectedId}
          onSelect={onSelect}
          expandedIds={expandedIds}
          toggleExpand={toggleExpand}
          documentCounts={documentCounts}
          isLast={index === tree.length - 1}
        />
      ))}
    </div>
  );
}
