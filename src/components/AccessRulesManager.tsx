"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, ToggleLeft, ToggleRight } from "lucide-react";

interface AccessRule {
  id: string;
  ruleType: "EMAIL" | "DOMAIN";
  pattern: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  createdBy: { name: string | null; email: string };
}

export function AccessRulesManager() {
  const [rules, setRules] = useState<AccessRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ruleType, setRuleType] = useState<"EMAIL" | "DOMAIN">("EMAIL");
  const [pattern, setPattern] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/access-rules");
      if (!res.ok) throw new Error("Không tải được danh sách quy tắc");
      setRules(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/access-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruleType, pattern, description }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tạo quy tắc thất bại");
      setPattern("");
      setDescription("");
      await loadRules();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleRule(id: string, isActive: boolean) {
    await fetch(`/api/access-rules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    await loadRules();
  }

  async function deleteRule(id: string) {
    if (!confirm("Xóa quy tắc này?")) return;
    await fetch(`/api/access-rules/${id}`, { method: "DELETE" });
    await loadRules();
  }

  return (
    <div className="space-y-8">
      <section className="vb-card">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
          Thêm quy tắc truy cập nội bộ
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Cấp quyền xem tài liệu nội bộ theo email cụ thể hoặc domain (ví dụ{" "}
          <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">
            *@haihv.vn
          </code>
          ).
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Loại quy tắc</label>
            <select
              className="vb-input"
              value={ruleType}
              onChange={(e) =>
                setRuleType(e.target.value as "EMAIL" | "DOMAIN")
              }
            >
              <option value="EMAIL">Email cụ thể</option>
              <option value="DOMAIN">Domain (*@haihv.vn)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {ruleType === "EMAIL" ? "Địa chỉ email" : "Pattern domain"}
            </label>
            <input
              className="vb-input"
              placeholder={
                ruleType === "EMAIL" ? "user@haihv.vn" : "*@haihv.vn"
              }
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Mô tả</label>
            <input
              className="vb-input"
              placeholder="Ghi chú (tùy chọn)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="vb-btn-primary disabled:opacity-50"
            >
              {submitting ? "Đang lưu…" : "Thêm quy tắc"}
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}
      </section>

      <section className="vb-card">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
          Quy tắc hiện tại
        </h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Đang tải…</p>
        ) : rules.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Chưa có quy tắc nào.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left dark:border-slate-700">
                  <th className="py-2 pr-4">Loại</th>
                  <th className="py-2 pr-4">Pattern</th>
                  <th className="py-2 pr-4">Mô tả</th>
                  <th className="py-2 pr-4">Trạng thái</th>
                  <th className="py-2">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr
                    key={rule.id}
                    className="border-b border-slate-100 dark:border-slate-800"
                  >
                    <td className="py-3 pr-4">
                      {rule.ruleType === "EMAIL" ? "Email" : "Domain"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-blue-600 dark:text-blue-300">
                      {rule.pattern}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {rule.description ?? "—"}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={
                          rule.isActive
                            ? "vb-badge-public"
                            : "vb-badge-internal"
                        }
                      >
                        {rule.isActive ? "Hoạt động" : "Tắt"}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggleRule(rule.id, rule.isActive)}
                          className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          title={rule.isActive ? "Tắt" : "Bật"}
                        >
                          {rule.isActive ? (
                            <ToggleRight className="size-4 text-emerald-600" />
                          ) : (
                            <ToggleLeft className="size-4 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRule(rule.id)}
                          className="rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:hover:bg-red-950/30"
                          title="Xóa"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
