import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminNav } from "@/components/AdminNav";
import { isAdmin } from "@/lib/permissions";

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div>
      <AdminNav />
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">
          Quản lý
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Tổng quan
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Xin chào, {session.user.name ?? session.user.email}
        </p>
      </div>

      <section className="grid gap-5 sm:grid-cols-2">
        {isAdmin(session.user) && (
          <>
            <Link href="/admin/repositories" className="vb-card transition hover:border-blue-300 dark:hover:border-blue-500/50">
              <h2 className="font-semibold text-slate-950 dark:text-white">Kho tài liệu</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Tạo kho công khai / nội bộ</p>
            </Link>
            <Link href="/admin/documents" className="vb-card transition hover:border-blue-300 dark:hover:border-blue-500/50">
              <h2 className="font-semibold text-slate-950 dark:text-white">Tài liệu</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Tải lên và quản lý tài liệu</p>
            </Link>
            <Link href="/admin/links" className="vb-card transition hover:border-blue-300 dark:hover:border-blue-500/50">
              <h2 className="font-semibold text-slate-950 dark:text-white">Liên kết</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Tạo link chia sẻ tùy chỉnh</p>
            </Link>
          </>
        )}
        {isAdmin(session.user) && (
          <Link href="/admin/access" className="vb-card transition hover:border-blue-300 dark:hover:border-blue-500/50">
            <h2 className="font-semibold text-slate-950 dark:text-white">Phân quyền</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Quản lý người dùng nội bộ</p>
          </Link>
        )}
      </section>
    </div>
  );
}