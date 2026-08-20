"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { ShareAutocomplete, type ShareSuggestion } from "@/components/ShareAutocomplete";
import { shareRuleLabel } from "@/lib/share-display";

interface ShareRule {
  id: string;
  ruleType: "EMAIL" | "DOMAIN";
  pattern: string;
}

interface RepositorySharePanelProps {
  repositoryId: string;
  visibility: "PUBLIC" | "INTERNAL";
  initialShareScope: "ALL_INTERNAL" | "RESTRICTED";
  initialRules: ShareRule[];
  onUpdated?: () => void;
}

export function RepositorySharePanel({
  repositoryId,
  visibility,
  initialShareScope,
  initialRules,
  onUpdated,
}: RepositorySharePanelProps) {
  const [shareScope, setShareScope] = useState(initialShareScope);
  const [rules, setRules] = useState(initialRules);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setShareScope(initialShareScope);
    setRules(initialRules);
  }, [initialShareScope, initialRules]);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/repositories/${repositoryId}/share`);
    if (!res.ok) return;
    const data = await res.json();
    setShareScope(data.shareScope);
    setRules(data.shareRules ?? []);
    onUpdated?.();
  }, [repositoryId, onUpdated]);

  async function setScope(scope: "ALL_INTERNAL" | "RESTRICTED") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${repositoryId}/share`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareScope: scope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Cập nhật thất bại");
      setShareScope(data.shareScope);
      setRules(data.shareRules ?? []);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setBusy(false);
    }
  }

  async function addRule(item: ShareSuggestion) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${repositoryId}/share-rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruleType: item.type, pattern: item.value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Thêm quy tắc thất bại");
      setShareScope(data.shareScope ?? "RESTRICTED");
      setRules(data.shareRules ?? []);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setBusy(false);
    }
  }

  async function removeRule(ruleId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/repositories/${repositoryId}/share-rules/${ruleId}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Xóa quy tắc thất bại");
      setShareScope(data.shareScope);
      setRules(data.shareRules ?? []);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setBusy(false);
    }
  }

  if (visibility !== "INTERNAL") {
    return (
      <p className="text-sm text-slate-500">
        Kho công khai — mọi người đều có thể xem.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Chọn ai trong nội bộ được phép xem kho này (khác với chia sẻ liên kết).
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => setScope("ALL_INTERNAL")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            shareScope === "ALL_INTERNAL"
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          Toàn bộ nội bộ
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setScope("RESTRICTED")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            shareScope === "RESTRICTED"
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          Danh sách giới hạn
        </button>
      </div>

      {shareScope === "RESTRICTED" && (
        <div className="space-y-3">
          <ShareAutocomplete onSelect={addRule} disabled={busy} />
          {rules.length === 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Chưa có ai trong danh sách — chỉ quản trị viên xem được kho.
            </p>
          )}
          {rules.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-800"
                >
                  <span>{shareRuleLabel(rule)}</span>
                  <button
                    type="button"
                    onClick={() => removeRule(rule.id)}
                    disabled={busy}
                    className="rounded p-0.5 text-slate-500 hover:text-red-600"
                    aria-label="Xóa"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
