import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getActiveInternalRules,
  normalizeDomainPattern,
} from "@/lib/access-control";
import { fetchUserDirectory } from "@/lib/data-cache";
import { canManageContent } from "@/lib/permissions";

interface Suggestion {
  type: "EMAIL" | "DOMAIN";
  value: string;
  label: string;
  hint?: string;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  if (q.length < 1) {
    return NextResponse.json({ items: [] });
  }

  const items: Suggestion[] = [];
  const seen = new Set<string>();

  function push(item: Suggestion) {
    const key = `${item.type}:${item.value}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  }

  // Đọc từ cache Redis (user directory + quy tắc nội bộ) rồi lọc trong bộ nhớ
  // thay vì query PostgreSQL theo từng phím gõ.
  const [directory, internalRules] = await Promise.all([
    fetchUserDirectory(),
    getActiveInternalRules(),
  ]);

  const users = directory
    .filter((user) => user.email.includes(q) || (user.name?.includes(q) ?? false))
    .slice(0, 8);

  for (const user of users) {
    push({
      type: "EMAIL",
      value: user.email,
      label: user.email,
      hint: user.name ?? undefined,
    });

    const at = user.email.indexOf("@");
    if (at > 0) {
      const domain = normalizeDomainPattern(user.email.slice(at));
      if (domain.includes(q) || q.includes(domain.replace("@", ""))) {
        push({
          type: "DOMAIN",
          value: domain,
          label: `*${domain}`,
          hint: "Toàn bộ domain",
        });
      }
    }
  }

  const rules = internalRules
    .filter((rule) => rule.pattern.includes(q))
    .slice(0, 8);

  for (const rule of rules) {
    push({
      type: rule.ruleType,
      value: rule.pattern,
      label:
        rule.ruleType === "DOMAIN"
          ? `*${rule.pattern.startsWith("@") ? rule.pattern : `@${rule.pattern}`}`
          : rule.pattern,
      hint: "Quy tắc nội bộ",
    });
  }

  if (q.includes("@") && !q.startsWith("@")) {
    const domainPart = q.slice(q.indexOf("@"));
    if (domainPart.length > 1) {
      const domain = normalizeDomainPattern(domainPart);
      push({
        type: "DOMAIN",
        value: domain,
        label: `*${domain}`,
        hint: "Thêm domain",
      });
    }
  } else if (q.startsWith("@") || q.startsWith("*@")) {
    const domain = normalizeDomainPattern(q);
    push({
      type: "DOMAIN",
      value: domain,
      label: `*${domain}`,
      hint: "Thêm domain",
    });
  }

  return NextResponse.json({ items: items.slice(0, 12) });
}
