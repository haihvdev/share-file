import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchAdminUserList } from "@/lib/data-cache";
import { canManageAccessRules, roleLabel, internalAccessLabel } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !canManageAccessRules(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await fetchAdminUserList(async () => {
    const rows = await prisma.user.findMany({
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

    return rows.map((u) => ({
      ...u,
      roleLabel: roleLabel(u.role),
      internalLabel: internalAccessLabel(u.isInternal),
    }));
  });

  return NextResponse.json(users);
}
