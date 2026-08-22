import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { cacheDel, cacheDelPattern, cachedJson } from "@/lib/infra";
import { repositoryListInclude } from "@/lib/repositories";
import { shareLinkListInclude } from "@/lib/share-links";

/**
 * Lớp cache Redis (fallback memory) cho các truy vấn PostgreSQL đọc thường xuyên.
 * TTL chỉ là lưới an toàn multi-instance; mọi route ghi đều chủ động invalidate.
 */

const REPOS_SUMMARY_TTL = 120;
const REPOS_MANAGER_TTL = 60;
const REPOSITORY_VIEW_TTL = 120;
const DOCUMENT_TTL = 120;
const DOCUMENT_LIST_TTL = 60;
const DOCUMENT_RENDER_TTL = 600;
const SHARE_LINK_TTL = 60;
const USERS_TTL = 60;
const USER_DIRECTORY_TTL = 120;

const repositoryViewInclude = {
  shareRules: { select: { ruleType: true, pattern: true } },
  documents: { orderBy: { title: "asc" as const } },
  folders: {
    select: { id: true, name: true, parentId: true, repositoryId: true },
    orderBy: { name: "asc" as const },
  },
} satisfies Prisma.RepositoryInclude;

const documentDetailInclude = {
  repository: { select: { id: true, name: true, slug: true, visibility: true } },
  uploader: { select: { name: true, email: true } },
} satisfies Prisma.DocumentInclude;

const documentListInclude = {
  repository: { select: { id: true, name: true, slug: true, visibility: true } },
  folder: { select: { id: true, name: true, parentId: true } },
  uploader: { select: { name: true, email: true } },
} satisfies Prisma.DocumentInclude;

/** Toàn bộ kho + shareRules + số tài liệu — nền chung cho mọi danh sách kho */
export function fetchRepositoriesSummary() {
  return cachedJson("repos:summary", REPOS_SUMMARY_TTL, () =>
    prisma.repository.findMany({
      include: {
        shareRules: { select: { ruleType: true, pattern: true } },
        _count: { select: { documents: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  );
}

export function fetchPublicRepositories() {
  return fetchRepositoriesSummary().then((repos) =>
    repos.filter((repo) => repo.visibility === "PUBLIC"),
  );
}

export function fetchInternalRepositories() {
  return fetchRepositoriesSummary().then((repos) =>
    repos.filter((repo) => repo.visibility === "INTERNAL"),
  );
}

/** Danh sách kho cho quản trị (kèm owner + đếm link chia sẻ) */
export function fetchManagerRepositories(
  where: Prisma.RepositoryWhereInput,
  cacheToken: string,
) {
  return cachedJson(`repos:manager:${cacheToken}`, REPOS_MANAGER_TTL, () =>
    prisma.repository.findMany({
      where,
      include: repositoryListInclude,
      orderBy: { updatedAt: "desc" },
    }),
  );
}

/** Bundle kho cho viewer: shareRules + documents + folders (theo slug hoặc id) */
export function fetchRepositoryViewBySlug(slug: string) {
  return cachedJson(`repo:view:slug:${slug}`, REPOSITORY_VIEW_TTL, () =>
    prisma.repository.findUnique({
      where: { slug },
      include: repositoryViewInclude,
    }),
  );
}

export function fetchRepositoryViewById(id: string) {
  return cachedJson(`repo:view:id:${id}`, REPOSITORY_VIEW_TTL, () =>
    prisma.repository.findUnique({
      where: { id },
      include: repositoryViewInclude,
    }),
  );
}

export interface DocumentListQuery {
  /** "public" = guest/người ngoài; "all" = nội bộ/quản trị */
  scope: "public" | "all";
  repositoryId?: string;
  /** "__root__" hoặc "" → thư mục gốc; undefined → không lọc */
  folderIdParam?: string | null;
  visibility?: "PUBLIC" | "INTERNAL" | null;
}

export function fetchDocumentList(query: DocumentListQuery) {
  const folderToken =
    query.folderIdParam === undefined || query.folderIdParam === null
      ? "any"
      : query.folderIdParam === "" || query.folderIdParam === "__root__"
        ? "root"
        : query.folderIdParam;
  const key = [
    "docs:list",
    query.scope,
    query.repositoryId ?? "all",
    folderToken,
    query.visibility ?? "all",
  ].join(":");

  return cachedJson(key, DOCUMENT_LIST_TTL, () =>
    prisma.document.findMany({
      where: {
        ...(query.scope === "public" ? { visibility: "PUBLIC" } : {}),
        ...(query.repositoryId ? { repositoryId: query.repositoryId } : {}),
        ...(query.visibility ? { visibility: query.visibility } : {}),
        ...(folderToken === "any"
          ? {}
          : { folderId: folderToken === "root" ? null : folderToken }),
      },
      include: documentListInclude,
      orderBy: [{ title: "asc" }, { updatedAt: "desc" }],
    }),
  );
}

export function fetchDocumentDetail(id: string) {
  return cachedJson(`doc:detail:${id}`, DOCUMENT_TTL, () =>
    prisma.document.findUnique({
      where: { id },
      include: documentDetailInclude,
    }),
  );
}

/** Nội dung đã render (text/html) của tài liệu — tốn S3 + CPU, cache dài hơn */
export function fetchRenderedDocumentContent(
  documentId: string,
  render: () => Promise<{ type: "html" | "text"; content: string } | null>,
) {
  return cachedJson(`doc:render:${documentId}`, DOCUMENT_RENDER_TTL, render);
}

export function fetchShareLinkBySlug(slug: string) {
  return cachedJson(`share:slug:${slug}`, SHARE_LINK_TTL, () =>
    prisma.shareLink.findUnique({
      where: { slug },
      include: shareLinkListInclude,
    }),
  );
}

/** Danh sách user kèm nhãn hiển thị cho trang quản trị */
export function fetchAdminUserList(
  build: () => Promise<
    Array<{
      id: string;
      email: string;
      name: string | null;
      role: string;
      isInternal: boolean;
      createdAt: Date;
      roleLabel: string;
      internalLabel: string;
    }>
  >,
) {
  return cachedJson("users:admin", USERS_TTL, build);
}

/** Directory email/tên cho gợi ý chia sẻ (share-suggest) */
export function fetchUserDirectory() {
  return cachedJson("users:dir", USER_DIRECTORY_TTL, () =>
    prisma.user.findMany({
      select: { email: true, name: true },
      orderBy: { email: "asc" },
    }),
  );
}

/** Xóa mọi cache phát sinh từ bảng repository (danh sách, viewer, danh sách tài liệu) */
export async function invalidateRepositoryData(): Promise<void> {
  await Promise.all([
    cacheDelPattern("repos:*"),
    cacheDelPattern("repo:view:*"),
    cacheDelPattern("docs:list:*"),
  ]);
}

/** Xóa cache của một tài liệu + toàn bộ dữ liệu kho chứa nó */
export async function invalidateDocumentData(
  documentId: string,
): Promise<void> {
  await Promise.all([
    cacheDel(`doc:access:${documentId}`),
    cacheDel(`doc:detail:${documentId}`),
    cacheDel(`doc:render:${documentId}`),
    invalidateRepositoryData(),
  ]);
}

/** Xóa cache share-link theo slug (cũ và mới khi đổi slug) */
export async function invalidateShareLinkSlugs(
  ...slugs: Array<string | undefined | null>
): Promise<void> {
  const unique = slugs.filter((slug): slug is string => Boolean(slug));
  await Promise.all(unique.map((slug) => cacheDel(`share:slug:${slug}`)));
}

/** Share-link nhúng tên/slug kho — xóa toàn bộ khi kho bị xóa hoặc đổi slug */
export async function invalidateAllShareLinkCache(): Promise<void> {
  await cacheDelPattern("share:slug:*");
}

/** Xóa cache danh sách user (admin + directory) */
export async function invalidateUserData(): Promise<void> {
  await Promise.all([cacheDel("users:admin"), cacheDel("users:dir")]);
}
