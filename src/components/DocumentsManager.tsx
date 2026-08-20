"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Trash2, Upload } from "lucide-react";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { formatBytes } from "@/lib/utils";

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
  repository: { id: string; name: string; slug: string } | null;
}

export function DocumentsManager() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [reposLoading, setReposLoading] = useState(true);
  const [docsLoading, setDocsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [repositoryId, setRepositoryId] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const selectedRepo = repos.find((r) => r.id === repositoryId) ?? null;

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

  const loadDocuments = useCallback(async (repoId: string) => {
    if (!repoId) {
      setDocuments([]);
      return;
    }
    setDocsLoading(true);
    try {
      const res = await fetch(`/api/documents?repositoryId=${encodeURIComponent(repoId)}`);
      if (!res.ok) throw new Error("Không tải được danh sách tài liệu");
      setDocuments(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setDocsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  useEffect(() => {
    if (!repositoryId) {
      setDocuments([]);
      return;
    }
    loadDocuments(repositoryId);
  }, [repositoryId, loadDocuments]);

  function handleRepositoryChange(nextId: string) {
    setRepositoryId(nextId);
    setError(null);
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
      if (title.trim()) formData.append("title", title.trim());
      const res = await fetch("/api/documents", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tải lên thất bại");
      setTitle("");
      setFile(null);
      const input = document.getElementById("doc-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await loadDocuments(repositoryId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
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
    await loadDocuments(repositoryId);
  }

  const listLoading = reposLoading || docsLoading;

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="vb-card space-y-4">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Tải lên tài liệu</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Chỉ quản trị viên được thêm tài liệu. Tài liệu kế thừa phạm vi của kho đã chọn.
        </p>
        {repos.length === 0 && !reposLoading ? (
          <p className="text-sm text-amber-700 dark:text-amber-300">Cần tạo kho tài liệu trước khi upload.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Kho tài liệu *</span>
                <select
                  className="vb-input"
                  value={repositoryId}
                  onChange={(e) => handleRepositoryChange(e.target.value)}
                  required
                  disabled={reposLoading}
                >
                  {repos.map((repo) => (
                    <option key={repo.id} value={repo.id}>
                      {repo.name} ({repo.visibility === "PUBLIC" ? "Công khai" : "Nội bộ"})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Tiêu đề</span>
                <input className="vb-input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">File *</span>
              <input
                id="doc-file"
                type="file"
                className="vb-input"
                accept=".pdf,.txt,.doc,.docx,.xls,.xlsx"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required
              />
              <span className="text-xs text-slate-500">pdf, txt, doc, docx, xls, xlsx — tối đa 50MB</span>
            </label>
          </>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          className="vb-btn-primary inline-flex items-center gap-2"
          disabled={submitting || repos.length === 0 || !repositoryId}
        >
          <Upload className="size-4" />
          {submitting ? "Đang tải lên..." : "Tải lên"}
        </button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              Danh sách tài liệu
              {selectedRepo ? (
                <span className="font-normal text-slate-600 dark:text-slate-300">
                  {" "}
                  — {selectedRepo.name} ({documents.length})
                </span>
              ) : null}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Chỉ hiển thị tài liệu trong kho đã chọn ở trên.
            </p>
          </div>
          {repos.length > 0 && (
            <label className="block min-w-[12rem] space-y-1">
              <span className="text-xs font-medium text-slate-500">Lọc theo kho</span>
              <select
                className="vb-input"
                value={repositoryId}
                onChange={(e) => handleRepositoryChange(e.target.value)}
                disabled={reposLoading}
                aria-label="Chọn kho để xem tài liệu"
              >
                {repos.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {listLoading ? (
          <p className="text-sm text-slate-500">Đang tải...</p>
        ) : !repositoryId ? (
          <p className="vb-card text-sm">Chọn kho tài liệu để xem danh sách.</p>
        ) : documents.length === 0 ? (
          <p className="vb-card text-sm">Kho này chưa có tài liệu.</p>
        ) : (
          <div className="grid gap-3">
            {documents.map((doc) => (
              <article
                key={doc.id}
                className="vb-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{doc.title}</h3>
                    <VisibilityBadge visibility={doc.visibility} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {doc.fileName}
                    {doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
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
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-600"
                  >
                    <Trash2 className="size-3.5" />
                    Xóa
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
