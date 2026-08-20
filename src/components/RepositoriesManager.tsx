"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { VisibilityBadge } from "@/components/VisibilityBadge";

interface Repository {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: "PUBLIC" | "INTERNAL";
  _count: { documents: number; shareLinks: number };
}

export function RepositoriesManager() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "INTERNAL">("INTERNAL");

  const loadRepos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/repositories");
      if (!res.ok) throw new Error("Không tải được danh sách kho");
      setRepos(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRepos(); }, [loadRepos]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug: slug || undefined, description, visibility }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tạo kho thất bại");
      setName(""); setSlug(""); setDescription(""); setVisibility("INTERNAL");
      await loadRepos();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally { setSubmitting(false); }
  }

  async function handleDelete(id: string, repoName: string) {
    if (!confirm(`Xóa kho "${repoName}"?`)) return;
    const res = await fetch(`/api/repositories/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Xóa kho thất bại"); return; }
    await loadRepos();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="vb-card space-y-4">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Tạo kho tài liệu mới</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">Chọn <strong>Công khai</strong> (public) hoặc <strong>Nội bộ</strong> (local).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5"><span className="text-sm font-medium">Tên kho *</span>
            <input className="vb-input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <label className="block space-y-1.5"><span className="text-sm font-medium">Slug</span>
            <input className="vb-input" value={slug} onChange={(e) => setSlug(e.target.value)} /></label>
        </div>
        <label className="block space-y-1.5"><span className="text-sm font-medium">Mô tả</span>
          <textarea className="vb-input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="block space-y-1.5"><span className="text-sm font-medium">Phạm vi</span>
          <select className="vb-input" value={visibility} onChange={(e) => setVisibility(e.target.value as "PUBLIC" | "INTERNAL")}>
            <option value="PUBLIC">Công khai</option><option value="INTERNAL">Nội bộ</option>
          </select></label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="vb-btn-primary" disabled={submitting}>{submitting ? "Đang tạo..." : "Tạo kho"}</button>
      </form>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Danh sách kho ({repos.length})</h2>
        {loading ? <p className="text-sm text-slate-500">Đang tải...</p> : repos.length === 0 ? <p className="vb-card text-sm">Chưa có kho.</p> : (
          <div className="grid gap-4">{repos.map((repo) => (
            <article key={repo.id} className="vb-card flex justify-between gap-3">
              <div><div className="flex gap-2 items-center"><h3 className="font-semibold">{repo.name}</h3><VisibilityBadge visibility={repo.visibility} /></div>
                <p className="text-xs text-slate-500">/{repo.slug}</p>
                {repo.description && <p className="text-sm text-slate-600">{repo.description}</p>}
                <p className="text-xs text-slate-500">{repo._count.documents} tài liệu</p></div>
              <button type="button" onClick={() => handleDelete(repo.id, repo.name)} className="text-sm text-red-600"><Trash2 className="inline size-4" /> Xóa</button>
            </article>
          ))}</div>
        )}
      </section>
    </div>
  );
}
