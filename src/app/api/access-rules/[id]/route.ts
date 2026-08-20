import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateAccessRulesCache } from "@/lib/access-control";
import { canManageAccessRules } from "@/lib/permissions";
import { logEvent } from "@/lib/infra";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();

  const rule = await prisma.internalAccessRule.update({
    where: { id },
    data: {
      isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
      description:
        body.description !== undefined
          ? String(body.description).trim() || null
          : undefined,
    },
  });

  await invalidateAccessRulesCache();
  void logEvent({
    level: "info",
    category: "access-rule",
    message: "Cập nhật quy tắc phân quyền nội bộ",
    userId: session.user.id,
    email: session.user.email ?? undefined,
    metadata: { ruleId: id, isActive: rule.isActive },
  });

  return NextResponse.json(rule);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.internalAccessRule.delete({ where: { id } });

  await invalidateAccessRulesCache();
  void logEvent({
    level: "info",
    category: "access-rule",
    message: "Xóa quy tắc phân quyền nội bộ",
    userId: session.user.id,
    email: session.user.email ?? undefined,
    metadata: { ruleId: id },
  });

  return NextResponse.json({ ok: true });
}
