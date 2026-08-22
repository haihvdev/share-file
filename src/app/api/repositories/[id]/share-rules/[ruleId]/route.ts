import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateRepositoryData } from "@/lib/data-cache";
import { canManageContent } from "@/lib/permissions";
import { repositoryShareInclude } from "@/lib/repositories";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; ruleId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, ruleId } = await params;
  const rule = await prisma.repositoryShareRule.findFirst({
    where: { id: ruleId, repositoryId: id },
  });
  if (!rule) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.repositoryShareRule.delete({ where: { id: ruleId } });

  const remaining = await prisma.repositoryShareRule.count({
    where: { repositoryId: id },
  });

  if (remaining === 0) {
    await prisma.repository.update({
      where: { id },
      data: { shareScope: "ALL_INTERNAL" },
    });
  }

  const updated = await prisma.repository.findUnique({
    where: { id },
    include: repositoryShareInclude,
  });

  await invalidateRepositoryData();

  return NextResponse.json({
    shareScope: updated?.shareScope,
    shareRules: updated?.shareRules,
  });
}
