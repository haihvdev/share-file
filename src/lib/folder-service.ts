import { prisma } from "@/lib/prisma";
import { folderPathKey } from "@/lib/folders";

/** Tìm hoặc tạo thư mục theo tên trong cùng parent */
export async function findOrCreateFolder(
  repositoryId: string,
  name: string,
  parentId: string | null,
) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Tên thư mục không hợp lệ");

  const existing = await prisma.folder.findFirst({
    where: { repositoryId, parentId, name: trimmed },
  });
  if (existing) return existing;

  return prisma.folder.create({
    data: { repositoryId, name: trimmed, parentId },
  });
}

/**
 * Đảm bảo toàn bộ cấu trúc thư mục từ danh sách đường dẫn.
 * Trả về map "a/b/c" → folderId ("" = root).
 */
export async function ensureFolderPaths(
  repositoryId: string,
  paths: string[][],
  rootParentId: string | null = null,
): Promise<Record<string, string | null>> {
  const map: Record<string, string | null> = { "": rootParentId };

  for (const parts of paths) {
    let parentId = rootParentId;
    for (let i = 0; i < parts.length; i++) {
      const key = folderPathKey(parts.slice(0, i + 1));
      if (map[key] !== undefined) {
        parentId = map[key];
        continue;
      }
      const folder = await findOrCreateFolder(repositoryId, parts[i], parentId);
      map[key] = folder.id;
      parentId = folder.id;
    }
  }

  return map;
}

/** Xóa đệ quy thư mục và tài liệu con (kèm S3) */
export async function deleteFolderRecursive(
  folderId: string,
  deleteS3: (key: string) => Promise<void>,
) {
  const children = await prisma.folder.findMany({
    where: { parentId: folderId },
    select: { id: true },
  });

  for (const child of children) {
    await deleteFolderRecursive(child.id, deleteS3);
  }

  const docs = await prisma.document.findMany({
    where: { folderId },
    select: { id: true, s3Key: true },
  });

  for (const doc of docs) {
    if (doc.s3Key) {
      try {
        await deleteS3(doc.s3Key);
      } catch {
        // ignore
      }
    }
    await prisma.document.delete({ where: { id: doc.id } });
  }

  await prisma.folder.delete({ where: { id: folderId } });
}
