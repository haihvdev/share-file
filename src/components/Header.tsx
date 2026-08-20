"use client";

import Image from "next/image";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { SignInButton } from "./SignInButton";
import { isAdmin, isSuperAdmin } from "@/lib/permissions";

export function Header() {
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();

  const ThemeIcon =
    theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  return (
    <header className="pointer-events-auto sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 shadow-sm shadow-slate-200/50 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/85 dark:shadow-black/20">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:gap-3"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/20">
            <Image
              src="/vbdlis/appicon.png"
              alt=""
              width={28}
              height={28}
              className="object-contain drop-shadow-sm"
            />
          </span>
          <span className="hidden min-w-0 leading-tight sm:inline">
            Share File
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link
            href="/"
            className="rounded-md px-2 py-2 transition hover:bg-slate-100 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 sm:px-3 dark:hover:bg-slate-900 dark:hover:text-blue-300"
          >
            Trang chủ
          </Link>
          {session?.user && (
            <Link
              href="/admin"
              className="rounded-md px-2 py-2 transition hover:bg-slate-100 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 sm:px-3 dark:hover:bg-slate-900 dark:hover:text-blue-300"
            >
              Quản lý
            </Link>
          )}
          {session?.user && isSuperAdmin(session.user) && (
            <span className="hidden rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700 sm:inline dark:bg-violet-500/15 dark:text-violet-300">
              Super Admin
            </span>
          )}
          {session?.user && isAdmin(session.user) && !isSuperAdmin(session.user) && (
            <span className="hidden rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700 sm:inline dark:bg-blue-500/15 dark:text-blue-300">
              Admin
            </span>
          )}
          {session?.user && session.user.isInternal && !isAdmin(session.user) && (
            <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 sm:inline dark:bg-emerald-500/15 dark:text-emerald-300">
              Nội bộ
            </span>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Đổi giao diện"
            className="ml-1 inline-flex size-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-blue-200 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:text-blue-300"
          >
            <ThemeIcon className="size-5" />
          </button>

          {session?.user ? (
            <div className="ml-1 flex items-center gap-2">
              <span className="hidden max-w-[140px] truncate text-xs text-slate-500 sm:inline dark:text-slate-400">
                {session.user.name ?? session.user.email}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="vb-btn-secondary !px-3 !py-1.5 text-xs"
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <SignInButton className="ml-1 !px-3 !py-1.5 text-xs" />
          )}
        </nav>
      </div>
    </header>
  );
}
