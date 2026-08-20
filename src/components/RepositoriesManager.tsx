"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, UserLock } from "lucide-react";
import { RepositorySharePanel } from "@/components/RepositorySharePanel";
import { ShareLinkButton } from "@/components/ShareLinkButton";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { shareScopeLabel } from "@/lib/share-display";

interface ShareRule {
  id: string;
  ruleType: "EMAIL" | "DOMAIN";
  pattern: string;
}

interface Repository {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: "PUBLIC" | "INTERNAL";
  shareScope: "ALL_INTERNAL" | "RESTRICTED";
  shareRules: ShareRule[];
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
  const [expandedShareId, setExpandedShareId] = useState<string | null>(null);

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

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: slug || undefined,
          description: description || undefined,
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tạo kho thất bại");
      setName("");
      setSlug("");
      setDescription("");
      setVisibility("INTERNAL");
      await loadRepos();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string, repoName: string) {
    if (!confirm(`Xóa kho "${repoName}"? Tài liệu trong kho cũng bị xóa.`)) return;
    const res = await fetch(`/api/repositories/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Xóa kho thất bại");
      return;
    }
    if (expandedShareId === id) setExpandedShareId(null);
    await loadRepos();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="vb-card space-y-4">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
          Tạo kho tài liệu mới
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Chọn <strong>Công khai</strong> hoặc <strong>Nội bộ</strong>.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Tên kho *</span>
            <input
              className="vb-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Slug</span>
            <input
              className="vb-input"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Tự tạo từ tên nếu bỏ trống"
            />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Mô tả</span>
          <textarea
            className="vb-input min-h-20"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Phạm vi</span>
          <select
            className="vb-input"
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as "PUBLIC" | "INTERNAL")
            }
          >
            <option value="PUBLIC">Công khai</option>
            <option value="INTERNAL">Nội bộ</option>
          </select>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="vb-btn-primary" disabled={submitting}>
          {submitting ? "Đang tạo..." : "Tạo kho"}
        </button>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Danh sách kho ({repos.length})</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Đang tải...</p>
        ) : repos.length === 0 ? (
          <p className="vb-card text-sm">Chưa có kho.</p>
        ) : (
          <div className="grid gap-4">
            {repos.map((repo) => (
              <article key={repo.id} className="vb-card">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="truncate font-semibold">{repo.name}</h3>
                    <VisibilityBadge visibility={repo.visibility} />
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {repo.visibility === "INTERNAL" && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedShareId((id) =>
                            id === repo.id ? null : repo.id,
                          )
                        }
                        aria-label={`Phân quyền nội bộ cho kho ${repo.name}`}
                        title="Phân quyền nội bộ"
                        className={`inline-flex rounded-md p-2 transition ${
                          expandedShareId === repo.id
                            ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                            : "text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                        }`}
                      >
                        <UserLock className="size-4" aria-hidden />
                      </button>
                    )}
                    <ShareLinkButton
                      path={`/r/${repo.slug}`}
                      name={repo.name}
                      label={null}
                    />
                    <button
                      type="button"
                      onClick={() => handleDelete(repo.id, repo.name)}
                      aria-label={`Xóa kho ${repo.name}`}
                      title={`Xóa kho ${repo.name}`}
                      className="inline-flex rounded-md p-2 text-red-600 transition hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
                <div className="mt-1">
                  <p className="text-xs text-slate-500">/{repo.slug}</p>
                  {repo.description && (
                    <p className="text-sm text-slate-600">{repo.description}</p>
                  )}
                  <p className="text-xs text-slate-500">
                    {repo._count.documents} tài liệu
                    {repo.visibility === "INTERNAL" && (
                      <> · {shareScopeLabel(repo.shareScope)}</>
                    )}
                  </p>
                </div>
                {expandedShareId === repo.id && (
                  <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                    <h4 className="mb-3 text-sm font-semibold">Phân quyền nội bộ</h4>
                    <RepositorySharePanel
                      repositoryId={repo.id}
                      visibility={repo.visibility}
                      initialShareScope={repo.shareScope}
                      initialRules={repo.shareRules}
                      onUpdated={loadRepos}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
