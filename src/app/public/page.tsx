import Link from "next/link";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { prisma } from "@/lib/prisma";

export default async function PublicPage() {
  const repositories = await prisma.repository.findMany({
    where: { visibility: "PUBLIC" },
    include: { _count: { select: { documents: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <section className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Công khai</p>
        <h1 className="mt-2 text-2xl font-bold">Tài liệu công khai</h1>
        <p className="mt-2 text-sm text-slate-600">Danh sách kho và tài liệu không cần đăng nhập.</p>
      </section>
      {repositories.length === 0 ? (
        <p className="vb-card text-sm text-slate-600">Chưa có kho công khai nào.</p>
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
    </div>
  );
}
