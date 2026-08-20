import type { InternalAccessRule, Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getAccessConfig, isSuperAdminEmail } from "@/lib/access-config";
import { cacheDelPattern, cacheGet, cacheSet } from "@/lib/infra";

const RULES_CACHE_KEY = "internal-access-rules";
const RULES_CACHE_TTL = 300;
const EMAIL_ACCESS_CACHE_TTL = 120;

type CachedRule = Pick<InternalAccessRule, "ruleType" | "pattern" | "isActive">;

export interface ResolvedAccess {
  role: Role;
  isInternal: boolean;
}

/** Chuẩn hóa pattern domain: `*@haihv.vn` hoặc `@haihv.vn` → `@haihv.vn` */
export function normalizeDomainPattern(pattern: string): string {
  const trimmed = pattern.trim().toLowerCase();
  if (trimmed.startsWith("*")) {
    return trimmed.slice(1);
  }
  if (!trimmed.startsWith("@")) {
    return `@${trimmed}`;
  }
  return trimmed;
}

/** Chuẩn hóa email cụ thể */
export function normalizeEmailPattern(pattern: string): string {
  return pattern.trim().toLowerCase();
}

export function matchesInternalAccessRule(
  email: string,
  rule: Pick<InternalAccessRule, "ruleType" | "pattern" | "isActive">,
): boolean {
  if (!rule.isActive) return false;

  const normalizedEmail = email.trim().toLowerCase();

  if (rule.ruleType === "EMAIL") {
    return normalizedEmail === normalizeEmailPattern(rule.pattern);
  }

  const domainSuffix = normalizeDomainPattern(rule.pattern);
  return normalizedEmail.endsWith(domainSuffix);
}

async function getActiveInternalRules(): Promise<CachedRule[]> {
  const cached = await cacheGet(RULES_CACHE_KEY);
  if (cached) {
    try {
      return JSON.parse(cached) as CachedRule[];
    } catch {
      /* ignore invalid cache */
    }
  }

  const rules = await prisma.internalAccessRule.findMany({
    where: { isActive: true },
    select: { ruleType: true, pattern: true, isActive: true },
  });

  await cacheSet(RULES_CACHE_KEY, JSON.stringify(rules), RULES_CACHE_TTL);
  return rules;
}

/** Xóa cache quy tắc sau khi admin thay đổi */
export async function invalidateAccessRulesCache(): Promise<void> {
  await cacheDelPattern("internal-access-rules*");
  await cacheDelPattern("access:email:*");
}

export async function emailMatchesInternalRules(email: string): Promise<boolean> {
  const rules = await getActiveInternalRules();
  return rules.some((rule) => matchesInternalAccessRule(email, rule));
}

/** Xác định role và quyền nội bộ sau SSO */
export async function resolveUserAccess(email: string): Promise<ResolvedAccess> {
  const normalizedEmail = email.trim().toLowerCase();
  const cacheKey = `access:email:${normalizedEmail}`;

  const cached = await cacheGet(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached) as ResolvedAccess;
    } catch {
      /* ignore invalid cache */
    }
  }

  const config = getAccessConfig();
  let access: ResolvedAccess;

  if (isSuperAdminEmail(normalizedEmail)) {
    access = { role: "SUPER_ADMIN", isInternal: true };
  } else if (config.adminEmails.includes(normalizedEmail)) {
    access = { role: "ADMIN", isInternal: true };
  } else {
    const hasInternalRule = await emailMatchesInternalRules(normalizedEmail);
    access = hasInternalRule
      ? { role: "USER", isInternal: true }
      : { role: "USER", isInternal: false };
  }

  await cacheSet(cacheKey, JSON.stringify(access), EMAIL_ACCESS_CACHE_TTL);
  return access;
}

/** Giữ role cao hơn khi user đã được nâng quyền thủ công trong DB */
export function mergeRole(existing: Role, resolved: Role): Role {
  const rank: Record<Role, number> = {
    USER: 0,
    ADMIN: 1,
    SUPER_ADMIN: 2,
  };
  return rank[existing] >= rank[resolved] ? existing : resolved;
}
