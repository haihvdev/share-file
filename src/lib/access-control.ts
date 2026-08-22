import type { InternalAccessRule, Role } from "@/generated/prisma/client";
import {
  matchesInternalAccessRule,
  normalizeDomainPattern,
  normalizeEmailPattern,
} from "@/lib/access-patterns";
import { prisma } from "@/lib/prisma";
import { getAccessConfig, isSuperAdminEmail } from "@/lib/access-config";
import { cacheDelPattern, cachedJson } from "@/lib/infra";
export {
  matchesInternalAccessRule,
  normalizeDomainPattern,
  normalizeEmailPattern,
} from "@/lib/access-patterns";

const RULES_CACHE_KEY = "internal-access-rules";
const RULES_CACHE_TTL = 300;
const EMAIL_ACCESS_CACHE_TTL = 120;

type CachedRule = Pick<InternalAccessRule, "ruleType" | "pattern" | "isActive">;

export interface ResolvedAccess {
  role: Role;
  isInternal: boolean;
}

/** Quy tắc nội bộ đang bật — cache Redis TTL 5 phút, invalidate khi admin thay đổi */
export async function getActiveInternalRules(): Promise<CachedRule[]> {
  return cachedJson(RULES_CACHE_KEY, RULES_CACHE_TTL, () =>
    prisma.internalAccessRule.findMany({
      where: { isActive: true },
      select: { ruleType: true, pattern: true, isActive: true },
    }),
  );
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

/** Xác định role và quyền nội bộ sau SSO — cache Redis TTL 2 phút theo email */
export async function resolveUserAccess(email: string): Promise<ResolvedAccess> {
  const normalizedEmail = email.trim().toLowerCase();

  return cachedJson(
    `access:email:${normalizedEmail}`,
    EMAIL_ACCESS_CACHE_TTL,
    async () => {
      const config = getAccessConfig();

      if (isSuperAdminEmail(normalizedEmail)) {
        return { role: "SUPER_ADMIN", isInternal: true };
      }
      if (config.adminEmails.includes(normalizedEmail)) {
        return { role: "ADMIN", isInternal: true };
      }

      const hasInternalRule = await emailMatchesInternalRules(normalizedEmail);
      return hasInternalRule
        ? { role: "USER", isInternal: true }
        : { role: "USER", isInternal: false };
    },
  );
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
