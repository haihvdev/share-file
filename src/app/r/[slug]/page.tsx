import { notFound } from "next/navigation";
import { FileArchive } from "lucide-react";
import { RepositoryBrowser, type BrowserDocument } from "@/components/RepositoryBrowser";
import { ShareLinkButton } from "@/components/ShareLinkButton";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { auth } from "@/lib/auth";
import { buildFolderTree } from "@/lib/folders";
import { prisma } from "@/lib/prisma";
import { canViewDocument, canViewRepository } from "@/lib/permissions";

export default async function RepositoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const { slug } = await params;
  const { doc } = await searchParams;
  const session = await auth();
  const user = session?.user ?? null;

  const repo = await prisma.repository.findUnique({
    where: { slug },
    include: {
      shareRules: { select: { ruleType: true, pattern: true } },
      documents: { orderBy: { title: "asc" } },
      folders: {
        select: { id: true, name: true, parentId: true, repositoryId: true },
        orderBy: { name: "asc" },
      },
    },
  });

  if (!repo || !canViewRepository(repo, user)) notFound();

  const documents: BrowserDocument[] = repo.documents
    .filter((d) => canViewDocument(d, user, repo))
    .map((d) => ({
      id: d.id,
      title: d.title,
      fileName: d.fileName,
      fileSize: d.fileSize,
      folderId: d.folderId,
    }));
  const folderTree = buildFolderTree(repo.folders);
  const initialDocId = doc && documents.some((d) => d.id === doc) ? doc : null;

  return (
    <div>
      <section className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{repo.name}</h1>
          <VisibilityBadge visibility={repo.visibility} />
          <ShareLinkButton path={`/r/${repo.slug}`} name={repo.name} />
          {documents.length > 0 && (
            <a
              href={`/api/repositories/${repo.id}/download`}
              className="vb-btn-secondary gap-1.5 text-sm"
              title="Tải toàn bộ kho dưới dạng ZIP"
            >
              <FileArchive className="size-4" aria-hidden /> Tải ZIP
            </a>
          )}
        </div>
        {repo.description && <p className="text-sm text-slate-600">{repo.description}</p>}
      </section>
      {documents.length === 0 ? (
        <p className="vb-card text-sm text-slate-600">Kho chưa có tài liệu.</p>
      ) : (
        <RepositoryBrowser
          repoSlug={repo.slug}
          documents={documents}
          folderTree={folderTree}
          initialDocId={initialDocId}
        />
      )}
    </div>
  );
}
