import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { loadDocumentBuffer, renderDocumentContent } from "@/lib/documents";
import { findDocumentWithRepositoryAccess } from "@/lib/document-access";
import { canViewDocument } from "@/lib/permissions";
import { getExtension } from "@/lib/utils";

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
    return NextResponse.json({ error: "Không có quyền xem" }, { status: 403 });
  }
  if (!document.s3Key) {
    return NextResponse.json({ error: "Tài liệu không có nội dung" }, { status: 400 });
  }

  const buffer = await loadDocumentBuffer(document.s3Key);
  const ext = getExtension(document.fileName ?? "");

  if (ext === "pdf") {
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": document.mimeType ?? "application/pdf",
        "Content-Disposition": `inline; filename="${encodeURIComponent(document.fileName ?? "document.pdf")}"`,
      },
    });
  }

  const rendered = await renderDocumentContent(buffer, document.fileName ?? "file");

  if (rendered.type === "text") {
    return NextResponse.json({ text: rendered.content });
  }
  if (rendered.type === "html") {
    return NextResponse.json({ html: rendered.content });
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": document.mimeType ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(document.fileName ?? "file")}"`,
    },
  });
}
