import type { Prisma, User } from "@/generated/prisma/client";
import { isAdmin, isInternalUser } from "@/lib/permissions";

type Viewer = Pick<User, "id" | "role" | "isInternal"> | null | undefined;

export function visibleRepositoryWhere(user?: Viewer): Prisma.RepositoryWhereInput {
  if (!user) return { visibility: "PUBLIC" };
  if (isAdmin(user) || isInternalUser(user)) return {};
  return { visibility: "PUBLIC" };
}

export function visibleDocumentWhere(user?: Viewer): Prisma.DocumentWhereInput {
  if (!user) return { visibility: "PUBLIC" };
  if (isAdmin(user) || isInternalUser(user)) return {};
  return { visibility: "PUBLIC" };
}
