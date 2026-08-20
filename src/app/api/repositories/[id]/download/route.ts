import { Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { loadDocumentBuffer } from "@/lib/documents";
import { resolveFolderPath } from "@/lib/folders";
import { prisma } from "@/lib/prisma";
import { canViewDocument, canViewRepository } from "@/lib/permissions";
import { sanitizeFileName } from "@/app/api/documents/[id]/download/route";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user ?? null;
  const { id } = await params;

  const repo = await prisma.repository.findUnique({
    where: { id },
    include: {
      shareRules: { select: { ruleType: true, pattern: true } },
      documents: { orderBy: { title: "asc" } },
      folders: {
        select: { id: true, name: true, parentId: true, repositoryId: true },
      },
    },
  });
  if (!repo) {
    return NextResponse.json({ error: "Không tìm thấy kho" }, { status: 404 });
  }
  if (!canViewRepository(repo, user)) {
    return NextResponse.json({ error: "Không có quyền tải" }, { status: 403 });
  }

  const folderById = new Map(repo.folders.map((f) => [f.id, f]));

  const downloadable = repo.documents.filter(
    (doc) => doc.s3Key && canViewDocument(doc, user, repo),
  );
  const skipped = repo.documents.filter((doc) => !doc.s3Key);
  if (downloadable.length === 0) {
    return NextResponse.json(
      { error: "Kho chưa có tài liệu để tải" },
      { status: 400 },
    );
  }

  const archive = new ZipArchive({ zlib: { level: 6 } });
  const usedNames = new Set<string>();

  for (const doc of downloadable) {
    const folderPath = resolveFolderPath(doc.folderId, folderById);
    let name = folderPath
      ? `${folderPath}/${sanitizeFileName(doc.fileName)}`
      : sanitizeFileName(doc.fileName);

    if (usedNames.has(name)) {
      const dot = name.lastIndexOf(".");
      const stem = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : "";
      let i = 2;
      while (usedNames.has(`${stem} (${i})${ext}`)) i++;
      name = `${stem} (${i})${ext}`;
    }
    usedNames.add(name);
    archive.append(await loadDocumentBuffer(doc.s3Key!), { name });
  }

  if (skipped.length > 0) {
    const lines = [
      "Các tài liệu sau là liên kết ngoài, không kèm theo trong file ZIP:",
      ...skipped.map((doc) => `- ${doc.title}${doc.externalUrl ? `: ${doc.externalUrl}` : ""}`),
    ];
    archive.append(lines.join("\n"), { name: "LIEN-KET-NGOAI.txt" });
  }

  void archive.finalize();

  return new NextResponse(Readable.toWeb(archive) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${repo.slug}.zip"`,
    },
  });
}
