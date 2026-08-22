import { prisma } from "@/lib/prisma";
import { cachedJson } from "@/lib/infra";

const DOCUMENT_ACCESS_TTL = 120;

const repositoryAccessInclude = {
  shareRules: { select: { ruleType: true, pattern: true } },
} as const;

/** Tài liệu + quyền truy cập kho — cache Redis, invalidate khi tài liệu/kho thay đổi */
export async function findDocumentWithRepositoryAccess(id: string) {
  return cachedJson(`doc:access:${id}`, DOCUMENT_ACCESS_TTL, () =>
    prisma.document.findUnique({
      where: { id },
      include: {
        repository: {
          include: repositoryAccessInclude,
        },
      },
    }),
  );
}
