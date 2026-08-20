"use client";

import { Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useShareLink } from "@/components/ShareLinkProvider";

interface ShareLinkButtonProps {
  /** Đường dẫn tương đối cần chia sẻ, ví dụ "/r/slug" hoặc "/r/slug?doc=id" */
  path: string;
  /** Tên đối tượng hiển thị trong hộp thoại */
  name: string;
  /** Nhãn nút; truyền null để chỉ hiển thị icon */
  label?: string | null;
  /** Tuỳ chỉnh class nút icon (khi label=null) */
  iconClassName?: string;
}

export function ShareLinkButton({
  path,
  name,
  label = "Chia sẻ liên kết",
  iconClassName,
}: ShareLinkButtonProps) {
  const { openShare } = useShareLink();
  const iconOnly = label === null;

  return (
    <button
      type="button"
      onClick={() => openShare(path, name)}
      aria-label={`Chia sẻ liên kết ${name}`}
      title={`Chia sẻ liên kết ${name}`}
      className={cn(
        iconOnly ? "vb-btn-icon" : "vb-btn-secondary gap-1.5 text-sm",
        iconOnly && iconClassName,
      )}
    >
      <Link2 className="size-4" aria-hidden />
      {!iconOnly && label}
    </button>
  );
}
