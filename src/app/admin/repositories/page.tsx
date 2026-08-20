import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminNav } from "@/components/AdminNav";
import { RepositoriesManager } from "@/components/RepositoriesManager";
import { canManageContent } from "@/lib/permissions";

export default async function AdminRepositoriesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canManageContent(session.user)) redirect("/admin");

  return (
    <div>
      <AdminNav />
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Quản lý</p>
        <h1 className="mt-2 text-2xl font-bold">Kho tài liệu</h1>
        <p className="mt-2 text-sm text-slate-600">Tạo kho công khai hoặc nội bộ, mỗi kho chứa nhiều tài liệu.</p>
      </div>
      <RepositoriesManager />
    </div>
  );
}
