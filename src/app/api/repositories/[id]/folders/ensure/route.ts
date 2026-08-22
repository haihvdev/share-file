import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ensureFolderPaths } from "@/lib/folder-service";
import { invalidateRepositoryData } from "@/lib/data-cache";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) {
    return NextResponse.json({ error: "Không tìm thấy kho" }, { status: 404 });
  }

  const body = await request.json();
  const paths = Array.isArray(body.paths) ? (body.paths as string[][]) : [];
  const rootParentId = body.parentId ? String(body.parentId) : null;

  if (rootParentId) {
    const parent = await prisma.folder.findFirst({
      where: { id: rootParentId, repositoryId: id },
    });
    if (!parent) {
      return NextResponse.json({ error: "Thư mục gốc không hợp lệ" }, { status: 400 });
    }
  }

  const map = await ensureFolderPaths(id, paths, rootParentId);
  await invalidateRepositoryData();
  return NextResponse.json({ folderMap: map });
}
