import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  normalizeDomainPattern,
  normalizeEmailPattern,
} from "@/lib/access-control";
import { prisma } from "@/lib/prisma";
import { invalidateRepositoryData } from "@/lib/data-cache";
import { canManageContent } from "@/lib/permissions";
import { repositoryShareInclude } from "@/lib/repositories";

export async function POST(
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
  if (repo.visibility !== "INTERNAL") {
    return NextResponse.json(
      { error: "Chỉ kho nội bộ mới cấu hình chia sẻ" },
      { status: 400 },
    );
  }

  const body = await request.json();
  const ruleType = body.ruleType === "DOMAIN" ? "DOMAIN" : "EMAIL";
  const rawPattern = String(body.pattern ?? "").trim();

  if (!rawPattern) {
    return NextResponse.json(
      { error: "Email hoặc domain không được để trống" },
      { status: 400 },
    );
  }

  const pattern =
    ruleType === "EMAIL"
      ? normalizeEmailPattern(rawPattern)
      : normalizeDomainPattern(rawPattern);

  if (ruleType === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pattern)) {
    return NextResponse.json({ error: "Email không hợp lệ" }, { status: 400 });
  }

  if (ruleType === "DOMAIN" && !pattern.startsWith("@")) {
    return NextResponse.json(
      { error: "Domain phải dạng *@tenmien hoặc @tenmien" },
      { status: 400 },
    );
  }

  try {
    const rule = await prisma.repositoryShareRule.create({
      data: {
        repositoryId: id,
        ruleType,
        pattern,
      },
    });

    await prisma.repository.update({
      where: { id },
      data: { shareScope: "RESTRICTED" },
    });

    const updated = await prisma.repository.findUnique({
      where: { id },
      include: repositoryShareInclude,
    });

    await invalidateRepositoryData();

    return NextResponse.json(
      { rule, shareScope: updated?.shareScope, shareRules: updated?.shareRules },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Quy tắc đã tồn tại" }, { status: 409 });
  }
}
