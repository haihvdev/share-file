import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { visibleRepositoryWhere } from "@/lib/content-access";
import { prisma } from "@/lib/prisma";
import { canManageContent } from "@/lib/permissions";
import { slugify } from "@/lib/utils";

export async function GET(request: Request) {
  const session = await auth();
  const user = session?.user ?? null;
  const { searchParams } = new URL(request.url);
  const visibility = searchParams.get("visibility") as
    | "PUBLIC"
    | "INTERNAL"
    | null;

  const where = {
    ...visibleRepositoryWhere(user),
    ...(visibility === "PUBLIC" || visibility === "INTERNAL"
      ? { visibility }
      : {}),
  };

  const repos = await prisma.repository.findMany({
    where,
    include: {
      _count: { select: { documents: true, shareLinks: true } },
      owner: { select: { name: true, email: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(repos);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContent(session.user)) {
    return NextResponse.json(
      { error: "Chỉ quản trị viên mới được tạo kho tài liệu" },
      { status: 403 },
    );
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const description = body.description ? String(body.description).trim() : null;
  const visibility = body.visibility === "PUBLIC" ? "PUBLIC" : "INTERNAL";
  const customSlug = body.slug ? slugify(String(body.slug)) : slugify(name);

  if (!name) {
    return NextResponse.json(
      { error: "Tên kho không được để trống" },
      { status: 400 },
    );
  }

  const existing = await prisma.repository.findUnique({
    where: { slug: customSlug },
  });
  if (existing) {
    return NextResponse.json({ error: "Slug đã tồn tại" }, { status: 409 });
  }

  const repo = await prisma.repository.create({
    data: {
      name,
      slug: customSlug,
      description,
      visibility,
      ownerId: session.user.id,
    },
  });

  return NextResponse.json(repo, { status: 201 });
}
