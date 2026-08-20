"use client";

import { useEffect, useState } from "react";
import { roleLabel, internalAccessLabel } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/client";

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  isInternal: boolean;
  createdAt: string;
}

export function UsersList() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then(setUsers)
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="vb-card">
      <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
        Người dùng đã đăng nhập SSO
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Quyền nội bộ được cập nhật tự động khi đăng nhập lại hoặc khi quy tắc
        thay đổi.
      </p>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Đang tải…</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left dark:border-slate-700">
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Tên</th>
                <th className="py-2 pr-4">Vai trò</th>
                <th className="py-2 pr-4">Quyền nội bộ</th>
                <th className="py-2">Đăng nhập lần đầu</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-slate-100 dark:border-slate-800"
                >
                  <td className="py-3 pr-4 font-mono">{user.email}</td>
                  <td className="py-3 pr-4">{user.name ?? "—"}</td>
                  <td className="py-3 pr-4">{roleLabel(user.role)}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={
                        user.isInternal
                          ? "vb-badge-public"
                          : "vb-badge-internal"
                      }
                    >
                      {internalAccessLabel(user.isInternal)}
                    </span>
                  </td>
                  <td className="py-3 text-slate-500">
                    {new Date(user.createdAt).toLocaleDateString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
