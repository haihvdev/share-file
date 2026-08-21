"use client";

import { useCallback, useEffect, useState } from "react";
import { Power, PowerOff, Trash2 } from "lucide-react";
import { ShareLinkButton } from "@/components/ShareLinkButton";
import { shareLinkTargetLabel, targetTypeLabel } from "@/lib/share-links";

type TargetType = "REPOSITORY" | "DOCUMENT" | "EXTERNAL";

interface ShareLinkRow {
  id: string;
  slug: string;
  title: string | null;
  description: string | null;
  targetType: TargetType;
  externalUrl: string | null;
  isActive: boolean;
  expiresAt: string | null;
  repository: { id: string; name: string; slug: string } | null;
  document: {
    id: string;
    title: string;
    repository: { slug: string; name: string } | null;
  } | null;
}

interface RepoOption {
  id: string;
  name: string;
  visibility: "PUBLIC" | "INTERNAL";
}

interface DocOption {
  id: string;
  title: string;
  repository: { name: string } | null;
}

const TARGET_TYPES: TargetType[] = ["REPOSITORY", "DOCUMENT", "EXTERNAL"];

export function ShareLinksManager() {
  const [links, setLinks] = useState<ShareLinkRow[]>([]);
  const [repos, setRepos] = useState<RepoOption[]>([]);
  const [docs, setDocs] = useState<DocOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [targetType, setTargetType] = useState<TargetType>("REPOSITORY");
  const [repositoryId, setRepositoryId] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [linksRes, reposRes, docsRes] = await Promise.all([
        fetch("/api/share-links"),
        fetch("/api/repositories"),
        fetch("/api/documents"),
      ]);
      if (!linksRes.ok || !reposRes.ok || !docsRes.ok) {
        throw new Error("Không tải được dữ liệu liên kết");
      }
      setLinks(await linksRes.json());
      setRepos(await reposRes.json());
      setDocs(await docsRes.json());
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
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/share-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          repositoryId: targetType === "REPOSITORY" ? repositoryId : undefined,
          documentId: targetType === "DOCUMENT" ? documentId : undefined,
          externalUrl: targetType === "EXTERNAL" ? externalUrl : undefined,
          slug: slug || undefined,
          title: title || undefined,
          expiresAt: expiresAt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tạo liên kết thất bại");
      setTargetType("REPOSITORY");
      setRepositoryId("");
      setDocumentId("");
      setExternalUrl("");
      setSlug("");
      setTitle("");
      setExpiresAt("");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(link: ShareLinkRow) {
    const res = await fetch(`/api/share-links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !link.isActive }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Cập nhật liên kết thất bại");
      return;
    }
    await loadData();
  }

  async function handleDelete(id: string, label: string) {
    if (!confirm(`Xóa liên kết "${label}"?`)) return;
    const res = await fetch(`/api/share-links/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Xóa liên kết thất bại");
      return;
    }
    await loadData();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="vb-card space-y-4">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
          Tạo liên kết chia sẻ mới
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Link ngắn <span className="font-mono">/s/&lt;slug&gt;</span> trỏ tới
          kho, tài liệu hoặc URL ngoài.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Loại đích *</span>
            <select
              className="vb-input"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as TargetType)}
            >
              {TARGET_TYPES.map((type) => (
                <option key={type} value={type}>
                  {targetTypeLabel(type)}
                </option>
              ))}
            </select>
          </label>
          {targetType === "REPOSITORY" && (
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Kho tài liệu *</span>
              <select
                className="vb-input"
                value={repositoryId}
                onChange={(e) => setRepositoryId(e.target.value)}
                required
              >
                <option value="">— Chọn kho —</option>
                {repos.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.name} (
                    {repo.visibility === "PUBLIC" ? "Công khai" : "Nội bộ"})
                  </option>
                ))}
              </select>
            </label>
          )}
          {targetType === "DOCUMENT" && (
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Tài liệu *</span>
              <select
                className="vb-input"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                required
              >
                <option value="">— Chọn tài liệu —</option>
                {docs
                  .filter((doc) => doc.repository !== null)
                  .map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title}
                      {doc.repository ? ` — ${doc.repository.name}` : ""}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {targetType === "EXTERNAL" && (
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">URL ngoài *</span>
              <input
                type="url"
                className="vb-input"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                required
              />
            </label>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Slug</span>
            <input
              className="vb-input"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Tự tạo nếu bỏ trống"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Tiêu đề</span>
            <input
              className="vb-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Ngày hết hạn</span>
            <input
              type="date"
              className="vb-input"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </label>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="vb-btn-primary" disabled={submitting}>
          {submitting ? "Đang tạo..." : "Tạo liên kết"}
        </button>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">
          Danh sách liên kết ({links.length})
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Đang tải...</p>
        ) : links.length === 0 ? (
          <p className="vb-card text-sm">Chưa có liên kết.</p>
        ) : (
          <div className="grid gap-4">
            {links.map((link) => {
              const expired =
                link.expiresAt !== null &&
                new Date(link.expiresAt).getTime() <= Date.now();
              return (
                <article key={link.id} className="vb-card">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-mono text-sm">
                        /s/{link.slug}
                      </span>
                      {expired ? (
                        <span className="vb-badge-internal">Hết hạn</span>
                      ) : link.isActive ? (
                        <span className="vb-badge-public">Đang bật</span>
                      ) : (
                        <span className="vb-badge-internal">Đã tắt</span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ShareLinkButton
                        path={`/s/${link.slug}`}
                        name={link.title ?? link.slug}
                        label={null}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggle(link)}
                        aria-label={link.isActive ? "Tắt liên kết" : "Bật liên kết"}
                        title={link.isActive ? "Tắt liên kết" : "Bật liên kết"}
                        className="vb-btn-icon"
                      >
                        {link.isActive ? (
                          <Power className="size-4" aria-hidden />
                        ) : (
                          <PowerOff className="size-4" aria-hidden />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDelete(link.id, link.title ?? link.slug)
                        }
                        aria-label={`Xóa liên kết ${link.title ?? link.slug}`}
                        title={`Xóa liên kết ${link.title ?? link.slug}`}
                        className="inline-flex rounded-md p-2 text-red-600 transition hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1">
                    <p className="text-sm text-slate-600">
                      {shareLinkTargetLabel(link)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {link.expiresAt
                        ? `Hết hạn: ${new Date(link.expiresAt).toLocaleDateString("vi-VN")}`
                        : "Không có hạn"}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
