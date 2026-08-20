import { RepositoryCard } from "@/components/RepositoryCard";
import { auth } from "@/lib/auth";
import { fetchVisibleRepositories } from "@/lib/repository-access";

export default async function HomePage() {
  const session = await auth();
  const user = session?.user ?? null;

  const repositories = await fetchVisibleRepositories(user);

  return (
    <div className="min-w-0">
      {repositories.length === 0 ? (
        <p className="vb-card text-sm text-slate-600">Chưa có kho tài liệu nào.</p>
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
