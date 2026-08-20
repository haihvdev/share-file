import Link from "next/link";
import { redirect } from "next/navigation";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin, isInternalUser } from "@/lib/permissions";

export default async function InternalPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const canAccess = isInternalUser(session.user) || isAdmin(session.user);
  if (!canAccess) {
    return (
      <div className="mx-auto max-w-lg">
        <section className="vb-card text-center">
          <h1 className="text-xl font-bold">Không có quyền truy cập</h1>
          <p className="mt-3 text-sm text-slate-600">Tài khoản chưa được cấp quyền nội bộ.</p>
          <Link href="/" className="vb-btn-secondary mt-6 inline-flex text-sm">Về trang chủ</Link>
        </section>
      </div>
    );
  }

  const repositories = await prisma.repository.findMany({
    where: { visibility: "INTERNAL" },
    include: { _count: { select: { documents: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <section className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Nội bộ</p>
        <h1 className="mt-2 text-2xl font-bold">Tài liệu nội bộ</h1>
        <p className="mt-2 text-sm text-slate-600">Xin chào, {session.user.name ?? session.user.email}</p>
      </section>
      {repositories.length === 0 ? (
        <p className="vb-card text-sm text-slate-600">Chưa có kho nội bộ nào.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {repositories.map((repo) => (
            <Link key={repo.id} href={`/r/${repo.slug}`} className="vb-card transition hover:border-blue-300">
              <div className="mb-2 flex items-center gap-2">
                <h2 className="font-semibold">{repo.name}</h2>
                <VisibilityBadge visibility={repo.visibility} />
              </div>
              {repo.description && <p className="text-sm text-slate-600">{repo.description}</p>}
              <p className="mt-3 text-xs text-slate-500">{repo._count.documents} tài liệu</p>
            </Link>
          ))}
        </div>
      )}
      {isAdmin(session.user) && (
        <Link href="/admin" className="vb-btn-primary mt-6 inline-flex text-sm">Quản lý tài liệu</Link>
      )}
    </div>
  );
}
