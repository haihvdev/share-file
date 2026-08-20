import type { Document, DocumentVisibility, Repository, Role, User } from "@/generated/prisma/client";
import {
  canViewDocumentWithRepository,
  canViewRepositoryWithShare,
  type RepositoryWithShare,
} from "@/lib/repository-share";

export function isSuperAdmin(user?: Pick<User, "role"> | null): boolean {
  return user?.role === "SUPER_ADMIN";
}

export function isAdmin(user?: Pick<User, "role"> | null): boolean {
  return user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
}

export function isInternalUser(
  user?: (Pick<User, "role" | "isInternal"> & { isInternal?: boolean }) | null,
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return Boolean(user.isInternal);
}

export function canViewDocument(
  doc: Pick<Document, "visibility" | "uploaderId" | "repositoryId">,
  user?: Pick<User, "id" | "role" | "isInternal"> & { email?: string | null } | null,
  repo?: RepositoryWithShare | null,
): boolean {
  return canViewDocumentWithRepository(doc, user, repo);
}

export function canViewRepository(
  repo: Pick<Repository, "visibility" | "ownerId" | "shareScope"> & {
    shareRules?: RepositoryWithShare["shareRules"];
  },
  user?: Pick<User, "id" | "role" | "isInternal"> & { email?: string | null } | null,
): boolean {
  return canViewRepositoryWithShare(repo, user);
}

export function canManage(
  ownerId: string,
  user?: Pick<User, "id" | "role"> | null,
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return ownerId === user.id;
}

/** Chỉ quản trị viên được tạo kho và upload tài liệu */
export function canManageContent(
  user?: Pick<User, "role"> | null,
): boolean {
  return isAdmin(user);
}

export function canManageAccessRules(
  user?: Pick<User, "role"> | null,
): boolean {
  return isAdmin(user);
}

export function visibilityLabel(visibility: DocumentVisibility): string {
  return visibility === "PUBLIC" ? "Công khai" : "Nội bộ";
}

export function roleLabel(role: Role): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "Quản trị tối cao";
    case "ADMIN":
      return "Quản trị";
    default:
      return "Người dùng";
  }
}

export function internalAccessLabel(isInternal: boolean): string {
  return isInternal ? "Nội bộ" : "Chưa cấp quyền";
}