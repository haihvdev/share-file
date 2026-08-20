export interface FolderRecord {
  id: string;
  name: string;
  parentId: string | null;
  repositoryId: string;
}

export interface FolderTreeNode extends FolderRecord {
  children: FolderTreeNode[];
}

/** Xây cây thư mục từ danh sách phẳng */
export function buildFolderTree(folders: FolderRecord[]): FolderTreeNode[] {
  const byId = new Map<string, FolderTreeNode>();
  const roots: FolderTreeNode[] = [];

  for (const folder of folders) {
    byId.set(folder.id, { ...folder, children: [] });
  }

  for (const folder of folders) {
    const node = byId.get(folder.id)!;
    if (folder.parentId && byId.has(folder.parentId)) {
      byId.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (nodes: FolderTreeNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    for (const node of nodes) sortNodes(node.children);
  };
  sortNodes(roots);

  return roots;
}

/** Tách đường dẫn tương đối thành các phần thư mục và tên file */
export function splitRelativePath(relativePath: string): {
  dirParts: string[];
  fileName: string;
} {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length === 0) {
    return { dirParts: [], fileName: "" };
  }
  const fileName = parts.pop()!;
  return { dirParts: parts, fileName };
}

/** Thu thập tất cả đường dẫn thư mục duy nhất từ danh sách relative paths */
export function collectFolderPaths(relativePaths: string[]): string[][] {
  const seen = new Set<string>();
  const paths: string[][] = [];

  for (const rel of relativePaths) {
    const { dirParts } = splitRelativePath(rel);
    for (let i = 1; i <= dirParts.length; i++) {
      const key = dirParts.slice(0, i).join("/");
      if (!seen.has(key)) {
        seen.add(key);
        paths.push(dirParts.slice(0, i));
      }
    }
  }

  paths.sort((a, b) => a.length - b.length || a.join("/").localeCompare(b.join("/"), "vi"));
  return paths;
}

export function folderPathKey(parts: string[]): string {
  return parts.join("/");
}

/** Lấy đường dẫn đầy đủ của thư mục từ map id → record */
export function resolveFolderPath(
  folderId: string | null | undefined,
  folderById: Map<string, FolderRecord>,
): string {
  if (!folderId) return "";
  const parts: string[] = [];
  let current: string | null = folderId;
  const visited = new Set<string>();

  while (current && !visited.has(current)) {
    visited.add(current);
    const folder = folderById.get(current);
    if (!folder) break;
    parts.unshift(folder.name);
    current = folder.parentId;
  }

  return parts.join("/");
}

/** Chuỗi breadcrumb từ gốc đến thư mục (không gồm gốc kho) */
export function getFolderBreadcrumb(
  folderId: string | null,
  folderById: Map<string, FolderRecord>,
): { id: string; name: string }[] {
  if (!folderId) return [];
  const parts: { id: string; name: string }[] = [];
  let current: string | null = folderId;
  const visited = new Set<string>();

  while (current && !visited.has(current)) {
    visited.add(current);
    const folder = folderById.get(current);
    if (!folder) break;
    parts.unshift({ id: folder.id, name: folder.name });
    current = folder.parentId;
  }

  return parts;
}

/** Đếm tài liệu theo folderId (null = gốc kho) */
export function countDocumentsByFolder(
  documents: { folderId: string | null }[],
): Record<string, number> {
  const counts: Record<string, number> = { "": 0 };
  for (const doc of documents) {
    const key = doc.folderId ?? "";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
