import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateRepositoryData } from "@/lib/data-cache";
import { canManageContent } from "@/lib/permissions";
import { repositoryShareInclude } from "@/lib/repositories";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = await prisma.repository.findUnique({
    where: { id },
    include: repositoryShareInclude,
  });
  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    shareScope: repo.shareScope,
    shareRules: repo.shareRules,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const shareScope =
    body.shareScope === "RESTRICTED" || body.shareScope === "ALL_INTERNAL"
      ? body.shareScope
      : undefined;

  if (!shareScope) {
    return NextResponse.json({ error: "shareScope không hợp lệ" }, { status: 400 });
  }

  const updated = await prisma.repository.update({
    where: { id },
    data: { shareScope },
    include: repositoryShareInclude,
  });

  await invalidateRepositoryData();

  return NextResponse.json({
    shareScope: updated.shareScope,
    shareRules: updated.shareRules,
  });
}
