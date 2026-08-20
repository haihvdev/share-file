import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandTitleProps {
  className?: string;
  /** Kích thước chữ dòng 2 — mặc định header */
  size?: "header" | "hero";
  /**
   * Header trên mobile:
   * - full: đủ 2 dòng (hero)
   * - compact: chỉ dòng 2, cho phép xuống dòng
   * - logo-only: chỉ logo (trang chủ có hero đầy đủ bên dưới)
   */
  mobileDisplay?: "full" | "compact" | "logo-only";
}

export function BrandTitle({
  className,
  size = "header",
  mobileDisplay = "full",
}: BrandTitleProps) {
  const isHero = size === "hero";
  const isLogoOnlyMobile = !isHero && mobileDisplay === "logo-only";
  const isCompactMobile = !isHero && mobileDisplay === "compact";

  return (
    <div className={cn("flex w-full max-w-full min-w-0 items-center gap-2.5 sm:gap-4", className)}>
      <Image
        src="/vbdlis/appicon.png"
        alt=""
        width={isHero ? 72 : 56}
        height={isHero ? 72 : 56}
        className={cn(
          "shrink-0 rounded-full object-contain",
          isHero ? "size-14 sm:size-[4.5rem]" : "size-9 sm:size-14",
        )}
        priority
      />
      <div
        className={cn(
          "min-w-0 max-w-full overflow-hidden leading-snug",
          isLogoOnlyMobile && "hidden sm:block",
        )}
      >
        <p
          className={cn(
            "break-words font-medium text-slate-500 dark:text-slate-400",
            isHero ? "text-sm sm:text-lg" : "text-xs sm:text-sm",
            isCompactMobile && "hidden sm:block",
          )}
        >
          Văn phòng đăng ký đất đai Bắc Ninh
        </p>
        <p
          className={cn(
            "break-words font-semibold text-slate-800 dark:text-slate-100",
            isHero ? "text-lg sm:text-2xl" : "text-sm sm:text-base",
            isCompactMobile &&
              "line-clamp-2 text-xs leading-tight sm:line-clamp-none sm:text-base sm:leading-snug",
          )}
        >
          Hệ thống chia sẻ tài liệu trực tuyến
        </p>
      </div>
    </div>
  );
}
