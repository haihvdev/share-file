import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContent, canViewRepository } from "@/lib/permissions";
import {
  invalidateAllShareLinkCache,
  invalidateRepositoryData,
} from "@/lib/data-cache";
import { repositoryShareInclude } from "@/lib/repositories";
import { slugify } from "@/lib/utils";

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
      ...repositoryShareInclude,
      _count: { select: { documents: true, shareLinks: true } },
      owner: { select: { name: true, email: true } },
      documents: {
        orderBy: { updatedAt: "desc" },
        include: {
          uploader: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!canViewRepository(repo, user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(repo);
}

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
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const name = body.name !== undefined ? String(body.name).trim() : undefined;
  const description =
    body.description !== undefined
      ? body.description
        ? String(body.description).trim()
        : null
      : undefined;
  const visibility =
    body.visibility === "PUBLIC" || body.visibility === "INTERNAL"
      ? body.visibility
      : undefined;

  let slug = undefined as string | undefined;
  if (body.slug !== undefined) {
    const nextSlug = slugify(String(body.slug));
    const clash = await prisma.repository.findFirst({
      where: { slug: nextSlug, NOT: { id } },
    });
    if (clash) {
      return NextResponse.json({ error: "Slug đã tồn tại" }, { status: 409 });
    }
    slug = nextSlug;
  }

  const updated = await prisma.repository.update({
    where: { id },
    data: {
      name,
      description,
      visibility,
      slug,
    },
    include: repositoryShareInclude,
  });

  if (visibility === "PUBLIC") {
    await prisma.document.updateMany({
      where: { repositoryId: id },
      data: { visibility: "PUBLIC" },
    });
  }

  await invalidateRepositoryData();
  if (slug !== undefined && slug !== repo.slug) {
    await invalidateAllShareLinkCache();
  }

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
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.repository.delete({ where: { id } });
  await invalidateRepositoryData();
  await invalidateAllShareLinkCache();
  return NextResponse.json({ ok: true });
}
