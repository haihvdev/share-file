import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canManageAccessRules } from "@/lib/permissions";
import { AdminNav } from "@/components/AdminNav";
import { AccessRulesManager } from "@/components/AccessRulesManager";
import { UsersList } from "@/components/UsersList";

export default async function AccessAdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canManageAccessRules(session.user)) redirect("/");

  return (
    <div>
      <AdminNav />
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">
          Phân quyền
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Người dùng nội bộ
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Cấp quyền truy cập nội bộ cho người dùng.
        </p>
      </div>

      <AccessRulesManager />

      <div className="mt-10">
        <UsersList />
      </div>
    </div>
  );
}
