import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  isShareLinkExpired,
  resolveShareLinkPath,
  shareLinkListInclude,
} from "@/lib/share-links";

export default async function ShareLinkRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const link = await prisma.shareLink.findUnique({
    where: { slug },
    include: shareLinkListInclude,
  });

  if (!link) notFound();

  const target =
    link.isActive && !isShareLinkExpired(link)
      ? resolveShareLinkPath(link)
      : null;

  if (target) redirect(target);

  return (
    <div className="mx-auto max-w-lg">
      <section className="vb-card text-center">
        <h1 className="text-xl font-bold text-slate-950 dark:text-white">
          Liên kết không còn hiệu lực
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          Liên kết chia sẻ này đã bị tắt, đã hết hạn, hoặc đích đến không còn tồn tại.
        </p>
        <Link href="/" className="vb-btn-secondary mt-6 inline-flex text-sm">
          Về trang chủ
        </Link>
      </section>
    </div>
  );
}
