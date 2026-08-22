import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";
import {
  generateShareSlug,
  normalizeExternalUrl,
  shareLinkListInclude,
} from "@/lib/share-links";
import { invalidateShareLinkSlugs } from "@/lib/data-cache";
import { slugify } from "@/lib/utils";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const links = await prisma.shareLink.findMany({
    include: shareLinkListInclude,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(links);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContent(session.user)) {
    return NextResponse.json(
      { error: "Chỉ quản trị viên mới được tạo liên kết chia sẻ" },
      { status: 403 },
    );
  }

  const body = await request.json();
  const targetType = String(body.targetType ?? "");
  if (
    targetType !== "REPOSITORY" &&
    targetType !== "DOCUMENT" &&
    targetType !== "EXTERNAL"
  ) {
    return NextResponse.json(
      { error: "Loại liên kết không hợp lệ" },
      { status: 400 },
    );
  }

  const title = body.title ? String(body.title).trim() : null;
  const description = body.description
    ? String(body.description).trim()
    : null;

  let targetFields: {
    repositoryId: string | null;
    documentId: string | null;
    externalUrl: string | null;
  };
  if (targetType === "REPOSITORY") {
    const repositoryId = String(body.repositoryId ?? "");
    const repo = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });
    if (!repo) {
      return NextResponse.json(
        { error: "Kho tài liệu không tồn tại" },
        { status: 404 },
      );
    }
    targetFields = { repositoryId: repo.id, documentId: null, externalUrl: null };
  } else if (targetType === "DOCUMENT") {
    const documentId = String(body.documentId ?? "");
    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      select: { id: true, repositoryId: true },
    });
    if (!doc) {
      return NextResponse.json(
        { error: "Tài liệu không tồn tại" },
        { status: 404 },
      );
    }
    if (doc.repositoryId === null) {
      return NextResponse.json(
        {
          error: "Tài liệu chưa thuộc kho nào nên không tạo được liên kết",
        },
        { status: 400 },
      );
    }
    targetFields = { repositoryId: null, documentId: doc.id, externalUrl: null };
  } else {
    const externalUrl = normalizeExternalUrl(String(body.externalUrl ?? ""));
    if (!externalUrl) {
      return NextResponse.json(
        { error: "URL không hợp lệ (chỉ nhận http/https)" },
        { status: 400 },
      );
    }
    targetFields = { repositoryId: null, documentId: null, externalUrl };
  }

  const requested = slugify(String(body.slug ?? body.title ?? ""));
  const slug = requested || generateShareSlug();
  const existing = await prisma.shareLink.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json({ error: "Slug đã tồn tại" }, { status: 409 });
  }

  let expiresAt: Date | null = null;
  if (body.expiresAt) {
    const d = new Date(String(body.expiresAt));
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json(
        { error: "Ngày hết hạn không hợp lệ" },
        { status: 400 },
      );
    }
    expiresAt = d;
  }

  const link = await prisma.shareLink.create({
    data: {
      title,
      description,
      targetType,
      slug,
      expiresAt,
      creatorId: session.user.id,
      ...targetFields,
    },
  });

  await invalidateShareLinkSlugs(slug);

  return NextResponse.json(link, { status: 201 });
}
