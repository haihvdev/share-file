import type { Prisma, User } from "@/generated/prisma/client";
import { canViewRepositoryWithShare } from "@/lib/repository-share";
import { isAdmin } from "@/lib/permissions";

type Viewer =
  | (Pick<User, "id" | "role" | "isInternal"> & { email?: string | null })
  | null
  | undefined;

/** Prisma where cho guest — chỉ kho công khai */
export function publicRepositoryWhere(): Prisma.RepositoryWhereInput {
  return { visibility: "PUBLIC" };
}

/** Lọc kho sau khi fetch (cần include shareRules) */
export function isRepositoryVisibleToUser(
  repo: {
    visibility: string;
    shareScope: string;
    shareRules?: { ruleType: string; pattern: string }[];
  },
  user?: Viewer,
): boolean {
  return canViewRepositoryWithShare(
    repo as Parameters<typeof canViewRepositoryWithShare>[0],
    user,
  );
}

export function visibleDocumentWhere(user?: Viewer): Prisma.DocumentWhereInput {
  if (!user) return { visibility: "PUBLIC" };
  if (isAdmin(user) || user.isInternal) return {};
  return { visibility: "PUBLIC" };
}