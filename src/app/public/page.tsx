import { RepositoryCard } from "@/components/RepositoryCard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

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
            <RepositoryCard key={repo.id} repo={repo} />
          ))}
        </div>
      )}
    </div>
  );
}
