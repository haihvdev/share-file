import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContent, canViewDocument } from "@/lib/permissions";
import { deleteFromS3 } from "@/lib/s3";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user ?? null;
  const { id } = await params;

  const document = await prisma.document.findUnique({
    where: { id },
    include: {
      repository: {
        select: { id: true, name: true, slug: true, visibility: true },
      },
      uploader: { select: { name: true, email: true } },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!canViewDocument(document, user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(document);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContent(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (document.s3Key) {
    try {
      await deleteFromS3(document.s3Key);
    } catch {
      // ignore
    }
  }

  await prisma.document.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
