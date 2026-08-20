import type { NextAuthConfig } from "next-auth";

function getAuthSecret(): string | undefined {
  return process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
}

/** Cấu hình Edge-safe — dùng cho middleware, không import Prisma/Node fs */
export const authConfig = {
  secret: getAuthSecret(),
  trustHost: true,
  pages: {
    signIn: "/login",
    error: "/",
  },
  providers: [],
  callbacks: {
    authorized({ auth: session, request }) {
      const { pathname } = request.nextUrl;
      const isProtected =
        pathname.startsWith("/admin") || pathname.startsWith("/internal");
      if (!isProtected) return true;
      return Boolean(session?.user);
    },
  },
} satisfies NextAuthConfig;
