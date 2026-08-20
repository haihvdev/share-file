import Link from "next/link";
import { notFound } from "next/navigation";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewRepository } from "@/lib/permissions";
import { formatBytes } from "@/lib/utils";

export default async function RepositoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  const user = session?.user ?? null;

  const repo = await prisma.repository.findUnique({
    where: { slug },
    include: { documents: { orderBy: { updatedAt: "desc" } } },
  });

  if (!repo || !canViewRepository(repo, user)) notFound();

  return (
    <div>
      <section className="mb-8">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{repo.name}</h1>
          <VisibilityBadge visibility={repo.visibility} />
        </div>
        {repo.description && <p className="text-sm text-slate-600">{repo.description}</p>}
      </section>
      {repo.documents.length === 0 ? (
        <p className="vb-card text-sm text-slate-600">Kho chưa có tài liệu.</p>
      ) : (
        <div className="grid gap-3">
          {repo.documents.map((doc) => (
            <Link key={doc.id} href={`/d/${doc.id}`} className="vb-card block transition hover:border-blue-300">
              <h2 className="font-medium">{doc.title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {doc.fileName}
                {doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
