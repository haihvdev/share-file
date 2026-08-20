import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageAccessRules } from "@/lib/permissions";
import { roleLabel, internalAccessLabel } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isInternal: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    users.map((u: (typeof users)[number]) => ({
      ...u,
      roleLabel: roleLabel(u.role),
      internalLabel: internalAccessLabel(u.isInternal),
    })),
  );
}
