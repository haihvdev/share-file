"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  ExternalLink,
  FolderPlus,
  Home,
  Trash2,
  Upload,
  ChevronDown,
} from "lucide-react";
import { FolderTreeView } from "@/components/FolderTreeView";
import { MobileFolderPicker } from "@/components/MobileFolderPicker";
import { UploadProgressBar } from "@/components/UploadProgressBar";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import {
  collectFolderPaths,
  countDocumentsByFolder,
  folderPathKey,
  getFolderBreadcrumb,
  splitRelativePath,
  type FolderRecord,
  type FolderTreeNode,
} from "@/lib/folders";
import type { UploadProgress } from "@/lib/upload-documents";
import { uploadDocumentsSequential, type UploadFileItem } from "@/lib/upload-documents";
import { formatBytes, getExtension, isViewableExtension } from "@/lib/utils";

interface Repository {
  id: string;
  name: string;
  visibility: "PUBLIC" | "INTERNAL";
}

interface DocumentItem {
  id: string;
  title: string;
  fileName: string | null;
  fileSize: number | null;
  visibility: "PUBLIC" | "INTERNAL";
  folderId: string | null;
  repository: { id: string; name: string; slug: string } | null;
}

export function DocumentsManager() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [folderTree, setFolderTree] = useState<FolderTreeNode[]>([]);
  const [flatFolders, setFlatFolders] = useState<FolderRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [allDocuments, setAllDocuments] = useState<DocumentItem[]>([]);
  const [reposLoading, setReposLoading] = useState(true);
  const [foldersLoading, setFoldersLoading] = useState(false);
  const [docsLoading, setDocsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [repositoryId, setRepositoryId] = useState("");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  const selectedRepo = repos.find((r) => r.id === repositoryId) ?? null;

  const folderById = useMemo(
    () => new Map(flatFolders.map((f) => [f.id, f])),
    [flatFolders],
  );
  const breadcrumb = useMemo(
    () => getFolderBreadcrumb(folderId, folderById),
    [folderId, folderById],
  );
  const documentCounts = useMemo(
    () => countDocumentsByFolder(allDocuments),
    [allDocuments],
  );

  const loadRepos = useCallback(async () => {
    setReposLoading(true);
    try {
      const res = await fetch("/api/repositories");
      if (!res.ok) throw new Error("Không tải được danh sách kho");
      const reposData = await res.json();
      setRepos(reposData);
      setRepositoryId((current) => current || reposData[0]?.id || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setReposLoading(false);
    }
  }, []);

  const loadFolders = useCallback(async (repoId: string) => {
    if (!repoId) {
      setFolderTree([]);
      setFlatFolders([]);
      return;
    }
    setFoldersLoading(true);
    try {
      const res = await fetch(`/api/repositories/${repoId}/folders`);
      if (!res.ok) throw new Error("Không tải được cây thư mục");
      const data = await res.json();
      setFolderTree(data.tree ?? []);
      setFlatFolders(data.folders ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setFoldersLoading(false);
    }
  }, []);

  const loadAllDocuments = useCallback(async (repoId: string) => {
    if (!repoId) {
      setAllDocuments([]);
      return;
    }
    try {
      const res = await fetch(`/api/documents?repositoryId=${encodeURIComponent(repoId)}`);
      if (!res.ok) throw new Error("Không tải được tài liệu");
      setAllDocuments(await res.json());
    } catch {
      // không chặn UI chính
    }
  }, []);

  const loadDocuments = useCallback(async (repoId: string, currentFolderId: string | null) => {
    if (!repoId) {
      setDocuments([]);
      return;
    }
    setDocsLoading(true);
    try {
      const folderParam =
        currentFolderId === null
          ? "&folderId=__root__"
          : `&folderId=${encodeURIComponent(currentFolderId)}`;
      const res = await fetch(
        `/api/documents?repositoryId=${encodeURIComponent(repoId)}${folderParam}`,
      );
      if (!res.ok) throw new Error("Không tải được danh sách tài liệu");
      setDocuments(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setDocsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (!repositoryId) return;
    await Promise.all([
      loadFolders(repositoryId),
      loadAllDocuments(repositoryId),
      loadDocuments(repositoryId, folderId),
    ]);
  }, [repositoryId, folderId, loadFolders, loadAllDocuments, loadDocuments]);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  useEffect(() => {
    if (!repositoryId) {
      setFolderTree([]);
      setFlatFolders([]);
      setDocuments([]);
      setAllDocuments([]);
      setFolderId(null);
      return;
    }
    setFolderId(null);
    void loadFolders(repositoryId);
    void loadAllDocuments(repositoryId);
  }, [repositoryId, loadFolders, loadAllDocuments]);

  useEffect(() => {
    if (!repositoryId) return;
    loadDocuments(repositoryId, folderId);
  }, [repositoryId, folderId, loadDocuments]);

  function handleRepositoryChange(nextId: string) {
    setRepositoryId(nextId);
    setFolderId(null);
    setError(null);
    setUploadOpen(false);
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!repositoryId || !newFolderName.trim()) return;
    setCreatingFolder(true);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${repositoryId}/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFolderName.trim(), parentId: folderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tạo thư mục thất bại");
      setNewFolderName("");
      await loadFolders(repositoryId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setCreatingFolder(false);
    }
  }

  async function handleDeleteFolder(id: string, name: string) {
    if (!confirm(`Xóa thư mục "${name}" và toàn bộ nội dung bên trong?`)) return;
    const res = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Xóa thư mục thất bại");
      return;
    }
    if (folderId === id) setFolderId(null);
    await refreshAll();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !repositoryId) return;
    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("repositoryId", repositoryId);
      if (folderId) formData.append("folderId", folderId);
      if (title.trim()) formData.append("title", title.trim());
      const res = await fetch("/api/documents", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tải lên thất bại");
      setTitle("");
      setFile(null);
      const input = document.getElementById("doc-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await refreshAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFolderUpload(fileList: FileList | null) {
    if (!fileList?.length || !repositoryId) return;

    const files = Array.from(fileList).filter((f) => {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const { fileName } = splitRelativePath(rel);
      if (!fileName) return false;
      return isViewableExtension(getExtension(fileName));
    });

    if (files.length === 0) {
      setError("Không có file định dạng hỗ trợ trong thư mục đã chọn");
      return;
    }

    setSubmitting(true);
    setError(null);
    setUploadOpen(true);
    setUploadProgress({
      totalFiles: files.length,
      completedFiles: 0,
      currentFileName: "",
      currentFilePercent: 0,
      failed: [],
    });

    try {
      const relativePaths = files.map(
        (f) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      );
      const dirPaths = collectFolderPaths(relativePaths);

      const ensureRes = await fetch(`/api/repositories/${repositoryId}/folders/ensure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: dirPaths, parentId: folderId }),
      });
      const ensureData = await ensureRes.json();
      if (!ensureRes.ok) throw new Error(ensureData.error ?? "Tạo cấu trúc thư mục thất bại");

      const folderMap: Record<string, string | null> = ensureData.folderMap ?? { "": folderId };

      const items: UploadFileItem[] = files.map((f) => {
        const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
        const { dirParts } = splitRelativePath(rel);
        const key = folderPathKey(dirParts);
        return {
          file: f,
          relativePath: rel,
          folderId: folderMap[key] ?? folderId,
        };
      });

      const result = await uploadDocumentsSequential(items, repositoryId, setUploadProgress);
      if (result.failed.length > 0) {
        setError(`${result.failed.length} file tải lên thất bại`);
      }
      await refreshAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
      setTimeout(() => setUploadProgress(null), 4000);
      const input = document.getElementById("doc-folder") as HTMLInputElement | null;
      if (input) input.value = "";
    }
  }

  async function handleDelete(id: string, docTitle: string) {
    if (!confirm(`Xóa tài liệu "${docTitle}"?`)) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Xóa thất bại");
      return;
    }
    await refreshAll();
  }

  const listLoading = reposLoading || docsLoading || foldersLoading;
  const busy = submitting || creatingFolder;
  const currentFolderName =
    folderId === null
      ? "Gốc kho"
      : (breadcrumb[breadcrumb.length - 1]?.name ?? "Thư mục");

  return (
    <div className="space-y-5">
      {/* Thanh chọn kho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
            Quản lý kho tài liệu
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Duyệt cây thư mục bên trái, xem và tải tài liệu bên phải.
          </p>
        </div>
        {repos.length > 0 && (
          <label className="block min-w-[14rem] space-y-1">
            <span className="text-xs font-medium text-slate-500">Kho tài liệu</span>
            <select
              className="vb-input"
              value={repositoryId}
              onChange={(e) => handleRepositoryChange(e.target.value)}
              disabled={reposLoading}
            >
              {repos.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.name} ({repo.visibility === "PUBLIC" ? "Công khai" : "Nội bộ"})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {repos.length === 0 && !reposLoading ? (
        <p className="vb-card text-sm text-amber-700 dark:text-amber-300">
          Cần tạo kho tài liệu trước khi quản lý.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="grid min-h-[32rem] lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
            {/* Cây thư mục */}
            <aside className="hidden lg:flex flex-col border-b border-amber-200/70 bg-gradient-to-b from-amber-50 via-amber-50/80 to-amber-100/50 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-800/60 lg:border-b-0 lg:border-r">
              <div className="border-b border-amber-200/60 px-4 py-3 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-amber-900 dark:text-slate-100">
                  Cây thư mục
                </h3>
                {selectedRepo && (
                  <p className="mt-0.5 truncate text-xs text-amber-800/70 dark:text-slate-400">
                    {selectedRepo.name}
                  </p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-3">
                {foldersLoading ? (
                  <p className="px-2 text-xs text-slate-500">Đang tải cây thư mục...</p>
                ) : (
                  <FolderTreeView
                    tree={folderTree}
                    selectedId={folderId}
                    onSelect={setFolderId}
                    documentCounts={documentCounts}
                    rootLabel="Gốc kho"
                  />
                )}
              </div>

              <div className="space-y-2 border-t border-amber-200/60 p-3 dark:border-slate-700">
                <form onSubmit={handleCreateFolder} className="flex gap-2">
                  <input
                    className="vb-input min-w-0 flex-1 text-sm"
                    placeholder="Thư mục mới..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    disabled={!repositoryId || creatingFolder}
                  />
                  <button
                    type="submit"
                    className="vb-btn-secondary shrink-0 p-2"
                    disabled={!repositoryId || !newFolderName.trim() || creatingFolder}
                    title="Tạo thư mục trong vị trí đang chọn"
                  >
                    <FolderPlus className="size-4" />
                  </button>
                </form>
                {folderId && (
                  <button
                    type="button"
                    className="w-full rounded-md border border-red-200/80 bg-white/60 px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900/40 dark:hover:bg-red-950/40"
                    onClick={() => {
                      const name = breadcrumb[breadcrumb.length - 1]?.name ?? "thư mục";
                      void handleDeleteFolder(folderId, name);
                    }}
                  >
                    Xóa &ldquo;{currentFolderName}&rdquo;
                  </button>
                )}
              </div>
            </aside>

            {/* Nội dung thư mục */}
            <div className="flex min-w-0 flex-col">
              {/* Breadcrumb + hành động */}
              <div
                className="border-b border-slate-200 px-4 py-3 dark:border-slate-700"
                data-folder-picker-anchor
              >
                <div className="mb-2 lg:hidden">
                  <MobileFolderPicker
                    tree={folderTree}
                    selectedId={folderId}
                    onSelect={setFolderId}
                    documentCounts={documentCounts}
                    rootLabel="Gốc kho"
                    footer={
                      <div className="space-y-2">
                        <form onSubmit={handleCreateFolder} className="flex gap-2">
                          <input
                            className="vb-input min-w-0 flex-1 text-sm"
                            placeholder="Thư mục mới..."
                            value={newFolderName}
                            onChange={(e) => setNewFolderName(e.target.value)}
                            disabled={!repositoryId || creatingFolder}
                          />
                          <button
                            type="submit"
                            className="vb-btn-secondary shrink-0 p-2"
                            disabled={!repositoryId || !newFolderName.trim() || creatingFolder}
                            title="Tạo thư mục"
                          >
                            <FolderPlus className="size-4" />
                          </button>
                        </form>
                        {folderId && (
                          <button
                            type="button"
                            className="w-full rounded-md border border-red-200/80 px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
                            onClick={() => {
                              const name = breadcrumb[breadcrumb.length - 1]?.name ?? "thư mục";
                              void handleDeleteFolder(folderId, name);
                            }}
                          >
                            Xóa &ldquo;{currentFolderName}&rdquo;
                          </button>
                        )}
                      </div>
                    }
                  />
                </div>
                <nav
                  className="hidden min-w-0 flex-wrap items-center gap-1 text-sm lg:flex"
                  aria-label="Đường dẫn thư mục"
                >
                  <button
                    type="button"
                    onClick={() => setFolderId(null)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Home className="size-3.5" />
                    <span>Gốc</span>
                  </button>
                  {breadcrumb.map((crumb) => (
                    <span key={crumb.id} className="flex items-center gap-1">
                      <ChevronRight className="size-3.5 text-slate-400" aria-hidden />
                      <button
                        type="button"
                        onClick={() => setFolderId(crumb.id)}
                        className="max-w-[10rem] truncate rounded px-1.5 py-0.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {crumb.name}
                      </button>
                    </span>
                  ))}
                </nav>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="hidden text-sm font-medium text-slate-800 dark:text-slate-100 lg:block">
                    {currentFolderName}
                    <span className="ml-2 font-normal text-slate-500">
                      ({documents.length} tài liệu)
                    </span>
                  </p>
                  <p className="text-sm text-slate-500 lg:hidden">
                    {documents.length} tài liệu
                  </p>
                  <button
                    type="button"
                    className="vb-btn-secondary inline-flex items-center gap-1.5 text-xs"
                    onClick={() => setUploadOpen((v) => !v)}
                  >
                    <Upload className="size-3.5" />
                    Tải lên
                    {uploadOpen ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronRight className="size-3.5 rotate-90" />
                    )}
                  </button>
                </div>
              </div>

              {/* Panel upload (thu gọn) */}
              {uploadOpen && (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 border-b border-slate-200 bg-slate-50/80 px-4 py-4 dark:border-slate-700 dark:bg-slate-900/50"
                >
                  <p className="text-xs text-slate-500">
                    Tải vào: <strong>{currentFolderName}</strong>
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Tiêu đề (tùy chọn)</span>
                      <input
                        className="vb-input text-sm"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">File đơn</span>
                      <input
                        id="doc-file"
                        type="file"
                        className="vb-input text-sm"
                        accept=".pdf,.txt,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-medium">Hoặc tải cả thư mục</span>
                      <input
                        id="doc-folder"
                        type="file"
                        className="vb-input text-sm"
                        // @ts-expect-error webkitdirectory is non-standard but widely supported
                        webkitdirectory=""
                        directory=""
                        multiple
                        disabled={busy}
                        onChange={(e) => void handleFolderUpload(e.target.files)}
                      />
                      <span className="text-xs text-slate-500">
                        Giữ nguyên cấu trúc con — chỉ file định dạng hỗ trợ.
                      </span>
                    </label>
                  </div>
                  <UploadProgressBar progress={uploadProgress} />
                  {error && <p className="text-sm text-red-600">{error}</p>}
                  <button
                    type="submit"
                    className="vb-btn-primary inline-flex items-center gap-2 text-sm"
                    disabled={busy || !repositoryId || !file}
                  >
                    <Upload className="size-4" />
                    {submitting && !uploadProgress ? "Đang tải..." : "Tải file đã chọn"}
                  </button>
                </form>
              )}

              {/* Danh sách tài liệu */}
              <div className="flex-1 overflow-y-auto p-4">
                {listLoading ? (
                  <p className="text-sm text-slate-500">Đang tải...</p>
                ) : !repositoryId ? (
                  <p className="text-sm text-slate-500">Chọn kho tài liệu.</p>
                ) : documents.length === 0 ? (
                  <div className="flex min-h-[12rem] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-center dark:border-slate-700 dark:bg-slate-900/30">
                    <p className="text-sm text-slate-500">Thư mục trống.</p>
                    <button
                      type="button"
                      className="vb-btn-secondary mt-3 text-xs"
                      onClick={() => setUploadOpen(true)}
                    >
                      Tải tài liệu vào đây
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                    {documents.map((doc) => (
                      <article
                        key={doc.id}
                        className="flex flex-col gap-3 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:bg-slate-900/40"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-medium">{doc.title}</h3>
                            <VisibilityBadge visibility={doc.visibility} />
                          </div>
                          <p className="truncate text-xs text-slate-500">
                            {doc.fileName}
                            {doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <Link
                            href={
                              doc.repository
                                ? `/r/${doc.repository.slug}?doc=${doc.id}`
                                : "#"
                            }
                            className="vb-btn-secondary inline-flex items-center gap-1 text-xs"
                            aria-disabled={!doc.repository}
                          >
                            <ExternalLink className="size-3.5" />
                            Xem
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc.id, doc.title)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="size-3.5" />
                            Xóa
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {!uploadOpen && error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/40">
          {error}
        </p>
      )}
    </div>
  );
}
