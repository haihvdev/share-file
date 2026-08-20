"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CadastralBackground } from "@/components/CadastralBackground";
import { Header } from "@/components/Header";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider>
        <div className="relative min-h-screen bg-slate-100 text-slate-950 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
          <div className="pointer-events-none fixed inset-0 -z-10 vb-bg-gradient" />
          <CadastralBackground />
          <div className="relative z-10 flex min-h-screen flex-col">
            <Header />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
              {children}
            </main>
            <footer className="pointer-events-auto mt-16 border-t border-slate-200/80 bg-white/70 py-6 text-center text-sm text-slate-500 dark:border-slate-800/80 dark:bg-slate-950/60 dark:text-slate-400">
              © 2026 vpdkbacninh.vn | haihv.vn
            </footer>
          </div>
        </div>
      </ThemeProvider>
    </SessionProvider>
  );
}
