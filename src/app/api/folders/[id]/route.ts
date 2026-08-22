import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { deleteFolderRecursive } from "@/lib/folder-service";
import { invalidateRepositoryData } from "@/lib/data-cache";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";
import { deleteFromS3 } from "@/lib/s3";

export async function PATCH(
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
  const folder = await prisma.folder.findUnique({ where: { id } });
  if (!folder) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Tên thư mục không được để trống" }, { status: 400 });
  }

  const duplicate = await prisma.folder.findFirst({
    where: {
      repositoryId: folder.repositoryId,
      parentId: folder.parentId,
      name,
      NOT: { id },
    },
  });
  if (duplicate) {
    return NextResponse.json({ error: "Đã tồn tại thư mục cùng tên" }, { status: 409 });
  }

  const updated = await prisma.folder.update({
    where: { id },
    data: { name },
  });
  await invalidateRepositoryData();
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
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
  const folder = await prisma.folder.findUnique({ where: { id } });
  if (!folder) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteFolderRecursive(id, deleteFromS3);
  await invalidateRepositoryData();
  return NextResponse.json({ ok: true });
}
