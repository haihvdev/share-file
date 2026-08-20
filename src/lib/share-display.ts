import type {
  InternalAccessRuleType,
  RepositoryShareScope,
} from "@/generated/prisma/client";

export type ShareRuleDisplay = {
  ruleType: InternalAccessRuleType;
  pattern: string;
};

export function shareScopeLabel(scope: RepositoryShareScope): string {
  return scope === "ALL_INTERNAL" ? "Toàn bộ nội bộ" : "Danh sách giới hạn";
}

export function shareRuleLabel(rule: ShareRuleDisplay): string {
  if (rule.ruleType === "DOMAIN") {
    const domain = rule.pattern.startsWith("@")
      ? rule.pattern
      : `@${rule.pattern}`;
    return `*${domain}`;
  }
  return rule.pattern;
}
