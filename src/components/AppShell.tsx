"use client";

import { usePathname } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CadastralBackground } from "@/components/CadastralBackground";
import { Header } from "@/components/Header";
import { ShareLinkProvider } from "@/components/ShareLinkProvider";
import { cn } from "@/lib/utils";

function isFullWidthRoute(pathname: string) {
  return pathname.startsWith("/r/");
}

function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const fullWidth = isFullWidthRoute(pathname);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-slate-100 text-slate-950 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
      <div className="pointer-events-none fixed inset-0 -z-10 vb-bg-gradient" />
      <CadastralBackground />
      <div className="relative z-10 flex min-h-screen min-w-0 flex-col">
        <Header fullWidth={fullWidth} />
        <main
          className={cn(
            "mx-auto w-full min-w-0 flex-1 px-4 sm:px-6",
            fullWidth ? "max-w-none py-6 sm:py-8" : "max-w-6xl py-10 sm:py-14",
          )}
        >
          {children}
        </main>
        <footer className="pointer-events-auto mt-16 border-t border-slate-200/80 bg-white/70 py-6 text-center text-sm text-slate-500 dark:border-slate-800/80 dark:bg-slate-950/60 dark:text-slate-400">
          © 2026 vpdkbacninh.vn | haihv.vn
        </footer>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider>
        <ShareLinkProvider>
          <ShellLayout>{children}</ShellLayout>
        </ShareLinkProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}