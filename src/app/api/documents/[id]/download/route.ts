import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { loadDocumentBuffer } from "@/lib/documents";
import { findDocumentWithRepositoryAccess } from "@/lib/document-access";
import { canViewDocument } from "@/lib/permissions";

/** Tên file an toàn: bỏ đường dẫn, fallback khi rỗng */
export function sanitizeFileName(fileName: string | null | undefined): string {
  const base = (fileName ?? "").split(/[\\/]/).pop()?.trim();
  return base || "document";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user ?? null;
  const { id } = await params;

  const document = await findDocumentWithRepositoryAccess(id);
  if (!document) {
    return NextResponse.json({ error: "Không tìm thấy tài liệu" }, { status: 404 });
  }
  if (!canViewDocument(document, user, document.repository)) {
    return NextResponse.json({ error: "Không có quyền tải" }, { status: 403 });
  }
  if (!document.s3Key) {
    return NextResponse.json({ error: "Tài liệu không có nội dung" }, { status: 400 });
  }

  const buffer = await loadDocumentBuffer(document.s3Key);
  const fileName = sanitizeFileName(document.fileName);

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": document.mimeType ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
      "Content-Length": String(buffer.length),
    },
  });
}
