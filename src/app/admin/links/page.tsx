import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminNav } from "@/components/AdminNav";
import { ShareLinksManager } from "@/components/ShareLinksManager";
import { canManageContent } from "@/lib/permissions";

export default async function AdminLinksPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canManageContent(session.user)) redirect("/admin");

  return (
    <div>
      <AdminNav />
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Quản lý</p>
        <h1 className="mt-2 text-2xl font-bold">Liên kết chia sẻ</h1>
        <p className="mt-2 text-sm text-slate-600">
          Tạo link ngắn /s/&lt;slug&gt; trỏ tới kho, tài liệu hoặc URL ngoài. Link vẫn tuân theo quyền của đích đến.
        </p>
      </div>
      <ShareLinksManager />
    </div>
  );
}
