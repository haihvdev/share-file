import type { Prisma, Role } from "@/generated/prisma/client";
import { isAdmin } from "@/lib/permissions";

export const repositoryListInclude = {
  shareRules: {
    select: { id: true, ruleType: true, pattern: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
  _count: { select: { documents: true, shareLinks: true } },
  owner: { select: { name: true, email: true } },
} satisfies Prisma.RepositoryInclude;

export const repositoryShareInclude = {
  shareRules: {
    select: { id: true, ruleType: true, pattern: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
} satisfies Prisma.RepositoryInclude;

export function repositoryManagerWhere(
  user?: Pick<{ role: Role }, "role"> | null,
): Prisma.RepositoryWhereInput {
  if (isAdmin(user)) return {};
  return { visibility: "PUBLIC" };
}
