"use client";

import { cn } from "@/lib/utils";
import type { UploadProgress } from "@/lib/upload-documents";
import { overallUploadPercent } from "@/lib/upload-documents";

interface UploadProgressBarProps {
  progress: UploadProgress | null;
  className?: string;
}

export function UploadProgressBar({ progress, className }: UploadProgressBarProps) {
  if (!progress || progress.totalFiles === 0) return null;

  const percent = overallUploadPercent(progress);
  const done = progress.completedFiles >= progress.totalFiles;
  const hasErrors = progress.failed.length > 0;

  return (
    <div className={cn("space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50", className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-slate-800 dark:text-slate-100">
          {done
            ? hasErrors
              ? `Hoàn tất với ${progress.failed.length} lỗi`
              : "Tải lên hoàn tất"
            : `Đang tải (${progress.completedFiles + (progress.currentFilePercent < 100 ? 1 : 0)}/${progress.totalFiles})`}
        </span>
        <span className="tabular-nums text-slate-500">{percent}%</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            hasErrors && done ? "bg-amber-500" : "bg-blue-600",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      {progress.currentFileName && !done && (
        <p className="truncate text-xs text-slate-500" title={progress.currentFileName}>
          {progress.currentFileName}
        </p>
      )}
      {hasErrors && (
        <ul className="max-h-24 space-y-1 overflow-y-auto text-xs text-red-600">
          {progress.failed.map((f) => (
            <li key={f.fileName}>
              {f.fileName}: {f.error}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
