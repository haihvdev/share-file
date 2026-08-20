import Link from "next/link";
import { VisibilityBadge } from "@/components/VisibilityBadge";

export interface RepositoryCardData {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  visibility: "PUBLIC" | "INTERNAL";
  _count: { documents: number };
}

export function RepositoryCard({ repo }: { repo: RepositoryCardData }) {
  return (
    <Link href={`/r/${repo.slug}`} className="vb-card transition hover:border-blue-300">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="font-semibold">{repo.name}</h2>
        <VisibilityBadge visibility={repo.visibility} />
      </div>
      {repo.description && <p className="text-sm text-slate-600">{repo.description}</p>}
      <p className="mt-3 text-xs text-slate-500">{repo._count.documents} tài liệu</p>
    </Link>
  );
}
