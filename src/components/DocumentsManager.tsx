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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [repositoryId, setRepositoryId] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reposRes, docsRes] = await Promise.all([
        fetch("/api/repositories"),
        fetch("/api/documents"),
      ]);
      if (!reposRes.ok || !docsRes.ok) throw new Error("Không tải được dữ liệu");
      const reposData = await reposRes.json();
      const docsData = await docsRes.json();
      setRepos(reposData);
      setDocuments(docsData);
      setRepositoryId((current) => current || reposData[0]?.id || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      if (!res.ok) throw new Error(data.error ?? "Upload thất bại");
      setTitle("");
      setFile(null);
      const input = document.getElementById("doc-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await loadData();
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
    await loadData();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="vb-card space-y-4">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Upload tài liệu</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Chỉ quản trị viên được thêm tài liệu. Tài liệu kế thừa phạm vi của kho đã chọn.
        </p>
        {repos.length === 0 ? (
          <p className="text-sm text-amber-700 dark:text-amber-300">Cần tạo kho tài liệu trước khi upload.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Kho tài liệu *</span>
                <select className="vb-input" value={repositoryId} onChange={(e) => setRepositoryId(e.target.value)} required>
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
              <input id="doc-file" type="file" className="vb-input" accept=".pdf,.txt,.doc,.docx,.xls,.xlsx"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
              <span className="text-xs text-slate-500">pdf, txt, doc, docx, xls, xlsx — tối đa 50MB</span>
            </label>
          </>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="vb-btn-primary inline-flex items-center gap-2" disabled={submitting || repos.length === 0}>
          <Upload className="size-4" />{submitting ? "Đang upload..." : "Upload"}
        </button>
      </form>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Danh sách tài liệu ({documents.length})</h2>
        {loading ? <p className="text-sm text-slate-500">Đang tải...</p> : documents.length === 0 ? (
          <p className="vb-card text-sm">Chưa có tài liệu.</p>
        ) : (
          <div className="grid gap-3">
            {documents.map((doc) => (
              <article key={doc.id} className="vb-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{doc.title}</h3>
                    <VisibilityBadge visibility={doc.visibility} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {doc.repository?.name ?? "—"} · {doc.fileName}
                    {doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/d/${doc.id}`} className="vb-btn-secondary inline-flex items-center gap-1 text-xs">
                    <ExternalLink className="size-3.5" />Xem
                  </Link>
                  <button type="button" onClick={() => handleDelete(doc.id, doc.title)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-600">
                    <Trash2 className="size-3.5" />Xóa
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
