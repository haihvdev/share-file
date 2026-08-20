import type { InternalAccessRule } from "@/generated/prisma/client";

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
