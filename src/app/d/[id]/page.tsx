import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentViewer } from "@/components/DocumentViewer";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewDocument } from "@/lib/permissions";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  const user = session?.user ?? null;

  const document = await prisma.document.findUnique({
    where: { id },
    include: { repository: { select: { name: true, slug: true } } },
  });

  if (!document || !canViewDocument(document, user)) notFound();

  return (
    <div>
      <section className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{document.title}</h1>
          <VisibilityBadge visibility={document.visibility} />
        </div>
        {document.repository && (
          <Link href={`/r/${document.repository.slug}`} className="text-sm text-blue-600 hover:underline">
            Kho: {document.repository.name}
          </Link>
        )}
      </section>
      <DocumentViewer
        documentId={document.id}
        fileName={document.fileName ?? "file"}
        mimeType={document.mimeType}
      />
    </div>
  );
}
