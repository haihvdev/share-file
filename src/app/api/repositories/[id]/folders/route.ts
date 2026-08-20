import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { buildFolderTree } from "@/lib/folders";
import { findOrCreateFolder } from "@/lib/folder-service";
import { prisma } from "@/lib/prisma";
import { canManageContent, canViewRepository } from "@/lib/permissions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user ?? null;
  const { id } = await params;

  const repo = await prisma.repository.findUnique({
    where: { id },
    include: { shareRules: { select: { ruleType: true, pattern: true } } },
  });
  if (!repo) {
    return NextResponse.json({ error: "Không tìm thấy kho" }, { status: 404 });
  }
  if (!canViewRepository(repo, user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const folders = await prisma.folder.findMany({
    where: { repositoryId: id },
    select: { id: true, name: true, parentId: true, repositoryId: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ folders, tree: buildFolderTree(folders) });
}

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
  const name = String(body.name ?? "").trim();
  const parentId = body.parentId ? String(body.parentId) : null;

  if (!name) {
    return NextResponse.json({ error: "Tên thư mục không được để trống" }, { status: 400 });
  }

  if (parentId) {
    const parent = await prisma.folder.findFirst({
      where: { id: parentId, repositoryId: id },
    });
    if (!parent) {
      return NextResponse.json({ error: "Thư mục cha không hợp lệ" }, { status: 400 });
    }
  }

  const duplicate = await prisma.folder.findFirst({
    where: { repositoryId: id, parentId, name },
  });
  if (duplicate) {
    return NextResponse.json({ error: "Đã tồn tại thư mục cùng tên" }, { status: 409 });
  }

  const folder = await findOrCreateFolder(id, name, parentId);
  return NextResponse.json(folder, { status: 201 });
}
