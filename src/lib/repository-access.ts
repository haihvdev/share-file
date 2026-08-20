import { prisma } from "@/lib/prisma";
import {
  filterVisibleRepositories,
  type RepositoryViewer,
} from "@/lib/repository-share";

const repositoryIncludeShare = {
  shareRules: { select: { ruleType: true, pattern: true } },
} as const;

export async function fetchVisibleRepositories(user?: RepositoryViewer | null) {
  const repos = await prisma.repository.findMany({
    include: {
      ...repositoryIncludeShare,
      _count: { select: { documents: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!user) {
    return repos.filter((repo) => repo.visibility === "PUBLIC");
  }

  return filterVisibleRepositories(repos, user);
}

// Re-export pure helpers for server routes that already import from here
export {
  filterVisibleRepositories,
  canViewRepositoryWithShare,
  canViewDocumentWithRepository,
  parseShareSuggestion,
  type RepositoryWithShare,
  type RepositoryViewer,
  type ShareRule,
} from "@/lib/repository-share";
