import type {
  Document,
  InternalAccessRuleType,
  Repository,
  RepositoryShareRule,
  User,
} from "@/generated/prisma/client";
import {
  matchesInternalAccessRule,
  normalizeDomainPattern,
  normalizeEmailPattern,
} from "@/lib/access-patterns";

export type ShareRule = Pick<RepositoryShareRule, "ruleType" | "pattern">;

export type RepositoryWithShare = Pick<
  Repository,
  "visibility" | "ownerId" | "shareScope"
> & {
  shareRules?: ShareRule[];
};

export type RepositoryViewer = Pick<User, "id" | "role" | "isInternal"> & {
  email?: string | null;
};

function isAdminRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function matchesRepositoryShareRule(
  email: string,
  rule: ShareRule,
): boolean {
  return matchesInternalAccessRule(email, { ...rule, isActive: true });
}

export function userMatchesRepositoryShareRules(
  email: string | null | undefined,
  rules: ShareRule[],
): boolean {
  if (!email || rules.length === 0) return false;
  return rules.some((rule) => matchesRepositoryShareRule(email, rule));
}

/** Kiểm tra quyền xem kho theo phạm vi và quy tắc chia sẻ */
export function canViewRepositoryWithShare(
  repo: RepositoryWithShare,
  user?: RepositoryViewer | null,
): boolean {
  if (repo.visibility === "PUBLIC") return true;
  if (!user) return false;
  if (isAdminRole(user.role)) return true;

  if (repo.shareScope === "ALL_INTERNAL") {
    return Boolean(user.isInternal);
  }

  return userMatchesRepositoryShareRules(user.email, repo.shareRules ?? []);
}

export function canViewDocumentWithRepository(
  doc: Pick<Document, "visibility" | "uploaderId" | "repositoryId">,
  user?: RepositoryViewer | null,
  repo?: RepositoryWithShare | null,
): boolean {
  if (doc.visibility === "PUBLIC") return true;
  if (!user) return false;
  if (isAdminRole(user.role)) return true;

  if (doc.repositoryId && repo) {
    return canViewRepositoryWithShare(repo, user);
  }

  return Boolean(user.isInternal);
}

export function filterVisibleRepositories<
  T extends RepositoryWithShare,
>(repos: T[], user?: RepositoryViewer | null): T[] {
  return repos.filter((repo) => canViewRepositoryWithShare(repo, user));
}

export function parseShareSuggestion(
  raw: string,
  ruleType: InternalAccessRuleType,
): string {
  return ruleType === "EMAIL"
    ? normalizeEmailPattern(raw)
    : normalizeDomainPattern(raw);
}
