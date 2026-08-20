import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { visibleDocumentWhere } from "@/lib/content-access";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";
import { buildS3Key, uploadToS3 } from "@/lib/s3";
import {
  getExtension,
  isViewableExtension,
  SUPPORTED_VIEW_EXTENSIONS,
} from "@/lib/utils";

const MAX_FILE_BYTES = 50 * 1024 * 1024;

export async function GET(request: Request) {
  const session = await auth();
  const user = session?.user ?? null;
  const { searchParams } = new URL(request.url);
  const repositoryId = searchParams.get("repositoryId") ?? undefined;
  const folderIdParam = searchParams.get("folderId");
  const visibility = searchParams.get("visibility") as
    | "PUBLIC"
    | "INTERNAL"
    | null;

  const where = {
    ...visibleDocumentWhere(user),
    ...(repositoryId ? { repositoryId } : {}),
    ...(visibility === "PUBLIC" || visibility === "INTERNAL"
      ? { visibility }
      : {}),
    ...(folderIdParam === "__root__" || folderIdParam === ""
      ? { folderId: null }
      : folderIdParam
        ? { folderId: folderIdParam }
        : {}),
  };

  const documents = await prisma.document.findMany({
    where,
    include: {
      repository: {
        select: { id: true, name: true, slug: true, visibility: true },
      },
      folder: { select: { id: true, name: true, parentId: true } },
      uploader: { select: { name: true, email: true } },
    },
    orderBy: [{ title: "asc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json(documents);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContent(session.user)) {
    return NextResponse.json(
      { error: "Chỉ quản trị viên mới được thêm tài liệu" },
      { status: 403 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const repositoryId = String(formData.get("repositoryId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const folderIdRaw = formData.get("folderId");
  const folderId =
    folderIdRaw && String(folderIdRaw).trim()
      ? String(folderIdRaw).trim()
      : null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu file tải lên" }, { status: 400 });
  }
  if (!repositoryId) {
    return NextResponse.json(
      { error: "Chưa chọn kho tài liệu" },
      { status: 400 },
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File vượt quá giới hạn 50MB" },
      { status: 400 },
    );
  }

  const ext = getExtension(file.name);
  if (!isViewableExtension(ext)) {
    return NextResponse.json(
      {
        error: `Định dạng không hỗ trợ. Cho phép: ${[...SUPPORTED_VIEW_EXTENSIONS].join(", ")}`,
      },
      { status: 400 },
    );
  }

  const repository = await prisma.repository.findUnique({
    where: { id: repositoryId },
  });
  if (!repository) {
    return NextResponse.json(
      { error: "Kho tài liệu không tồn tại" },
      { status: 404 },
    );
  }

  if (folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: folderId, repositoryId },
    });
    if (!folder) {
      return NextResponse.json(
        { error: "Thư mục không hợp lệ" },
        { status: 400 },
      );
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const s3Key = buildS3Key(session.user.id, file.name);
  await uploadToS3(s3Key, buffer, file.type || "application/octet-stream");

  const document = await prisma.document.create({
    data: {
      title: title || file.name,
      fileName: file.name,
      mimeType: file.type || null,
      fileSize: file.size,
      visibility: repository.visibility,
      source: "UPLOAD",
      s3Key,
      repositoryId: repository.id,
      folderId,
      uploaderId: session.user.id,
    },
    include: {
      repository: {
        select: { id: true, name: true, slug: true, visibility: true },
      },
      folder: { select: { id: true, name: true, parentId: true } },
      uploader: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json(document, { status: 201 });
}
