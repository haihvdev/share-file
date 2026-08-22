import { fetchRepositoriesSummary } from "@/lib/data-cache";
import {
  filterVisibleRepositories,
  type RepositoryViewer,
} from "@/lib/repository-share";

/** Danh sách kho hiển thị cho user — đọc từ cache Redis, lọc theo quyền */
export async function fetchVisibleRepositories(user?: RepositoryViewer | null) {
  const repos = await fetchRepositoriesSummary();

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
