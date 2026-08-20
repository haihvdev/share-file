import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { getObjectBuffer } from "@/lib/s3";
import { getExtension } from "@/lib/utils";

export async function renderDocumentContent(
  buffer: Buffer,
  fileName: string,
): Promise<{ type: "html" | "text" | "binary"; content: string | Buffer }> {
  const ext = getExtension(fileName);

  switch (ext) {
    case "txt":
      return { type: "text", content: buffer.toString("utf-8") };
    case "docx":
    case "doc": {
      const result = await mammoth.convertToHtml({ buffer });
      return { type: "html", content: result.value };
    }
    case "xlsx":
    case "xls": {
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const html = XLSX.utils.sheet_to_html(sheet);
      return { type: "html", content: html };
    }
    default:
      return { type: "binary", content: buffer };
  }
}

export async function loadDocumentBuffer(
  s3Key: string,
): Promise<Buffer> {
  return getObjectBuffer(s3Key);
}
