"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import { isAdmin } from "@/lib/permissions";

const links = [
  { href: "/admin", label: "Tổng quan", adminOnly: false },
  { href: "/admin/repositories", label: "Kho tài liệu", adminOnly: true },
  { href: "/admin/documents", label: "Tài liệu", adminOnly: true },
  { href: "/admin/links", label: "Liên kết", adminOnly: true },
  { href: "/admin/access", label: "Phân quyền", adminOnly: true },
];

export function AdminNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const admin = isAdmin(session?.user);

  return (
    <nav className="mb-8 flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
      {links.filter((link) => !link.adminOnly || admin).map((link) => {
        const active =
          link.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition",
              active
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-blue-300",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
