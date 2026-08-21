import type { LinkTargetType, Prisma } from "@/generated/prisma/client";
import { customAlphabet } from "nanoid";

export const shareLinkListInclude = {
  document: {
    select: {
      id: true,
      title: true,
      repository: { select: { slug: true, name: true } },
    },
  },
  repository: { select: { id: true, name: true, slug: true } },
  creator: { select: { name: true, email: true } },
} satisfies Prisma.ShareLinkInclude;

/** Thông tin tối thiểu để suy ra đích + nhãn hiển thị */
export type ShareLinkTargetInfo = {
  targetType: LinkTargetType;
  externalUrl: string | null;
  repository: { name: string; slug: string } | null;
  document: {
    id: string;
    title: string;
    repository: { slug: string; name: string } | null;
  } | null;
};

/** Đích thực tế; null khi đích không còn dùng được */
export function resolveShareLinkPath(link: ShareLinkTargetInfo): string | null {
  switch (link.targetType) {
    case "REPOSITORY":
      return link.repository ? `/r/${link.repository.slug}` : null;
    case "DOCUMENT":
      return link.document?.repository
        ? `/r/${link.document.repository.slug}?doc=${link.document.id}`
        : null;
    case "EXTERNAL":
      return link.externalUrl ?? null;
    default:
      return null;
  }
}

export function isShareLinkExpired(link: { expiresAt: Date | null }): boolean {
  return Boolean(link.expiresAt && link.expiresAt.getTime() <= Date.now());
}

export function shareLinkTargetLabel(link: ShareLinkTargetInfo): string {
  switch (link.targetType) {
    case "REPOSITORY":
      return link.repository
        ? `Kho: ${link.repository.name}`
        : "Kho đã bị xóa";
    case "DOCUMENT":
      return link.document
        ? `Tài liệu: ${link.document.title}`
        : "Tài liệu đã bị xóa";
    case "EXTERNAL":
      return `Liên kết ngoài: ${link.externalUrl ?? "—"}`;
    default:
      return "Không xác định";
  }
}

export function targetTypeLabel(targetType: LinkTargetType): string {
  if (targetType === "REPOSITORY") return "Kho tài liệu";
  if (targetType === "DOCUMENT") return "Tài liệu";
  return "Liên kết ngoài";
}

/** Chỉ nhận http/https; trả null nếu không hợp lệ */
export function normalizeExternalUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const generateShareSlug = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  8,
);
