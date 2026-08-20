export interface UploadProgress {
  totalFiles: number;
  completedFiles: number;
  currentFileName: string;
  currentFilePercent: number;
  failed: { fileName: string; error: string }[];
}

export function overallUploadPercent(progress: UploadProgress): number {
  if (progress.totalFiles === 0) return 0;
  const fileWeight = 1 / progress.totalFiles;
  const completed = progress.completedFiles * fileWeight;
  const current = (progress.currentFilePercent / 100) * fileWeight;
  return Math.min(100, Math.round((completed + current) * 100));
}

export interface UploadFileItem {
  file: File;
  relativePath: string;
  folderId: string | null;
}

export function uploadDocumentWithProgress(
  item: UploadFileItem,
  repositoryId: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", item.file, item.file.name);
    formData.append("repositoryId", repositoryId);
    if (item.folderId) formData.append("folderId", item.folderId);

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }
      let message = "Tải lên thất bại";
      try {
        const data = JSON.parse(xhr.responseText) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        // ignore
      }
      reject(new Error(message));
    });

    xhr.addEventListener("error", () => reject(new Error("Lỗi mạng")));
    xhr.open("POST", "/api/documents");
    xhr.send(formData);
  });
}

export async function uploadDocumentsSequential(
  items: UploadFileItem[],
  repositoryId: string,
  onUpdate: (progress: UploadProgress) => void,
): Promise<UploadProgress> {
  const progress: UploadProgress = {
    totalFiles: items.length,
    completedFiles: 0,
    currentFileName: "",
    currentFilePercent: 0,
    failed: [],
  };

  onUpdate({ ...progress });

  for (const item of items) {
    progress.currentFileName = item.relativePath || item.file.name;
    progress.currentFilePercent = 0;
    onUpdate({ ...progress });

    try {
      await uploadDocumentWithProgress(item, repositoryId, (percent) => {
        progress.currentFilePercent = percent;
        onUpdate({ ...progress });
      });
      progress.completedFiles += 1;
      progress.currentFilePercent = 100;
      onUpdate({ ...progress });
    } catch (e) {
      progress.failed.push({
        fileName: item.relativePath || item.file.name,
        error: e instanceof Error ? e.message : "Lỗi không xác định",
      });
      progress.completedFiles += 1;
      onUpdate({ ...progress });
    }
  }

  progress.currentFileName = "";
  progress.currentFilePercent = 0;
  onUpdate({ ...progress });
  return progress;
}
