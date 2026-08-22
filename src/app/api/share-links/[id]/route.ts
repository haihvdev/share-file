import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";
import { shareLinkListInclude } from "@/lib/share-links";
import { invalidateShareLinkSlugs } from "@/lib/data-cache";
import { slugify } from "@/lib/utils";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const link = await prisma.shareLink.findUnique({ where: { id } });
  if (!link) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();

  const data: {
    slug?: string;
    title?: string | null;
    description?: string | null;
    isActive?: boolean;
    expiresAt?: Date | null;
  } = {};

  if (typeof body.isActive === "boolean") {
    data.isActive = body.isActive;
  }

  if (body.slug !== undefined) {
    const slug = slugify(String(body.slug));
    if (!slug) {
      return NextResponse.json(
        { error: "Slug không hợp lệ" },
        { status: 400 },
      );
    }
    const conflict = await prisma.shareLink.findFirst({
      where: { slug, NOT: { id } },
    });
    if (conflict) {
      return NextResponse.json({ error: "Slug đã tồn tại" }, { status: 409 });
    }
    data.slug = slug;
  }

  if (body.expiresAt !== undefined) {
    if (body.expiresAt === null || body.expiresAt === "") {
      data.expiresAt = null;
    } else {
      const d = new Date(String(body.expiresAt));
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: "Ngày hết hạn không hợp lệ" },
          { status: 400 },
        );
      }
      data.expiresAt = d;
    }
  }

  if (body.title !== undefined) {
    data.title = body.title ? String(body.title).trim() : null;
  }
  if (body.description !== undefined) {
    data.description = body.description
      ? String(body.description).trim()
      : null;
  }

  const updated = await prisma.shareLink.update({
    where: { id },
    data,
    include: shareLinkListInclude,
  });

  await invalidateShareLinkSlugs(link.slug, updated.slug);

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const link = await prisma.shareLink.findUnique({ where: { id } });
  if (!link) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.shareLink.delete({ where: { id } });
  await invalidateShareLinkSlugs(link.slug);

  return NextResponse.json({ ok: true });
}
