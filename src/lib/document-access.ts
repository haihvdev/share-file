import { prisma } from "@/lib/prisma";

const repositoryAccessInclude = {
  shareRules: { select: { ruleType: true, pattern: true } },
} as const;

export async function findDocumentWithRepositoryAccess(id: string) {
  return prisma.document.findUnique({
    where: { id },
    include: {
      repository: {
        include: repositoryAccessInclude,
      },
    },
  });
}
