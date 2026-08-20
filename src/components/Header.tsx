"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Home, LayoutDashboard, LogIn, LogOut, Moon, Sun, Monitor } from "lucide-react";
import { BrandTitle } from "@/components/BrandTitle";
import { useTheme } from "./ThemeProvider";
import { SignInButton } from "./SignInButton";
import { isAdmin, isSuperAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const navIconBtn =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-md transition hover:bg-slate-100 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:hover:bg-slate-900 dark:hover:text-blue-300";

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const label = theme === "dark" ? "Tối" : theme === "light" ? "Sáng" : "Tự động";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Giao diện: ${label}. Bấm để đổi`}
      title={`Giao diện: ${label}`}
      className={navIconBtn}
    >
      <ThemeIcon className="size-5" aria-hidden />
    </button>
  );
}

export function Header({ fullWidth = false }: { fullWidth?: boolean }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header className="pointer-events-auto sticky top-0 z-40 overflow-x-clip border-b border-slate-200/80 bg-white/90 shadow-sm shadow-slate-200/50 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/90 dark:shadow-black/20">
      <div
        className={cn(
          "mx-auto grid w-full max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4",
          fullWidth ? "max-w-none" : "max-w-6xl",
        )}
      >
        <Link href="/" className="min-w-0 max-w-full">
          <BrandTitle mobileDisplay={isHome ? "full" : "compact"} />
        </Link>

        <nav className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-slate-600 sm:gap-1 dark:text-slate-300">
          <Link href="/" aria-label="Trang chủ" title="Trang chủ" className={cn(navIconBtn, "sm:hidden")}>
            <Home className="size-5" aria-hidden />
          </Link>
          <Link
            href="/"
            className="hidden rounded-md px-2 py-2 transition hover:bg-slate-100 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 sm:inline sm:px-3 dark:hover:bg-slate-900 dark:hover:text-blue-300"
          >
            Trang chủ
          </Link>
          {session?.user && (
            <Link
              href="/admin"
              aria-label="Quản lý"
              title="Quản lý"
              className={cn(
                navIconBtn,
                "gap-1.5 sm:size-auto sm:px-3 sm:py-2",
              )}
            >
              <LayoutDashboard className="size-5 sm:size-4" aria-hidden />
              <span className="hidden sm:inline">Quản lý</span>
            </Link>
          )}
          {session?.user && isSuperAdmin(session.user) && (
            <span className="hidden rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700 lg:inline dark:bg-violet-500/15 dark:text-violet-300">
              Quản trị tối cao
            </span>
          )}
          {session?.user && isAdmin(session.user) && !isSuperAdmin(session.user) && (
            <span className="hidden rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700 lg:inline dark:bg-blue-500/15 dark:text-blue-300">
              Quản trị viên
            </span>
          )}
          {session?.user && session.user.isInternal && !isAdmin(session.user) && (
            <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 lg:inline dark:bg-emerald-500/15 dark:text-emerald-300">
              Nội bộ
            </span>
          )}

          <ThemeToggle />

          {session?.user ? (
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="hidden max-w-[140px] truncate text-xs text-slate-500 md:inline dark:text-slate-400">
                {session.user.name ?? session.user.email}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className={cn(
                  navIconBtn,
                  "gap-1.5 sm:size-auto sm:border sm:border-slate-200 sm:bg-white sm:px-3 sm:py-1.5 sm:text-xs sm:shadow-sm sm:dark:border-slate-700 sm:dark:bg-slate-800",
                )}
              >
                <LogOut className="size-5 sm:size-4" aria-hidden />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          ) : (
            <SignInButton
              className="inline-flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-md !bg-transparent !p-0 !text-slate-600 !shadow-none transition hover:bg-slate-100 hover:!text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 sm:size-auto sm:!bg-blue-600 sm:!px-4 sm:!py-2 sm:!text-white sm:!shadow-sm dark:!text-slate-300 dark:hover:bg-slate-900 dark:hover:!text-blue-300 sm:dark:hover:!bg-blue-600"
            >
              <LogIn className="size-5 sm:size-4" aria-hidden />
              <span className="hidden sm:inline">Đăng nhập</span>
            </SignInButton>
          )}
        </nav>
      </div>
    </header>
  );
}
