import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageAccessRules } from "@/lib/permissions";
import {
  invalidateAccessRulesCache,
  normalizeDomainPattern,
  normalizeEmailPattern,
} from "@/lib/access-control";
import { logEvent } from "@/lib/infra";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rules = await prisma.internalAccessRule.findMany({
    include: {
      createdBy: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(rules);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const ruleType = body.ruleType === "DOMAIN" ? "DOMAIN" : "EMAIL";
  const rawPattern = String(body.pattern ?? "").trim();
  const description = body.description
    ? String(body.description).trim()
    : null;

  if (!rawPattern) {
    return NextResponse.json(
      { error: "Pattern không được để trống" },
      { status: 400 },
    );
  }

  const pattern =
    ruleType === "EMAIL"
      ? normalizeEmailPattern(rawPattern)
      : normalizeDomainPattern(rawPattern);

  if (ruleType === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pattern)) {
    return NextResponse.json(
      { error: "Email không hợp lệ" },
      { status: 400 },
    );
  }

  if (ruleType === "DOMAIN" && !pattern.startsWith("@")) {
    return NextResponse.json(
      { error: "Domain phải dạng *@haihv.vn hoặc @haihv.vn" },
      { status: 400 },
    );
  }

  try {
    const rule = await prisma.internalAccessRule.create({
      data: {
        ruleType,
        pattern,
        description,
        createdById: session.user.id,
      },
      include: {
        createdBy: { select: { name: true, email: true } },
      },
    });

    await invalidateAccessRulesCache();
    void logEvent({
      level: "info",
      category: "access-rule",
      message: "Tạo quy tắc phân quyền nội bộ",
      userId: session.user.id,
      email: session.user.email ?? undefined,
      metadata: { ruleType, pattern },
    });

    return NextResponse.json(rule, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Quy tắc đã tồn tại" },
      { status: 409 },
    );
  }
}
