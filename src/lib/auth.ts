import NextAuth from "next-auth";
import Keycloak from "next-auth/providers/keycloak";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/generated/prisma/client";
import { mergeRole, resolveUserAccess } from "@/lib/access-control";
import { isSuperAdminEmail } from "@/lib/access-config";
import { logEvent } from "@/lib/infra";
import { invalidateUserData } from "@/lib/data-cache";
import { authConfig } from "@/lib/auth.config";

async function upsertUserFromProfile(profile: {
  sub?: string;
  email?: string | null;
  name?: string | null;
}) {
  const keycloakId = profile.sub;
  const email = profile.email?.toLowerCase();
  if (!keycloakId || !email) return null;

  const access = await resolveUserAccess(email);

  const existing = await prisma.user.findUnique({ where: { keycloakId } });
  if (existing) {
    const role = isSuperAdminEmail(email)
      ? "SUPER_ADMIN"
      : mergeRole(existing.role, access.role);

    const needsUpdate =
      role !== existing.role ||
      access.isInternal !== existing.isInternal ||
      (profile.name && profile.name !== existing.name);

    if (needsUpdate) {
      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          role,
          isInternal: access.isInternal || isAdminRole(role),
          name: profile.name ?? existing.name,
        },
      });
      await invalidateUserData();
      return updated;
    }
    return existing;
  }

  const created = await prisma.user.create({
    data: {
      keycloakId,
      email,
      name: profile.name ?? email,
      role: access.role,
      isInternal: access.isInternal,
    },
  });
  await invalidateUserData();
  return created;
}

function isAdminRole(role: Role): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Keycloak({
      clientId: process.env.KEYCLOAK_CLIENT_ID!,
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET!,
      issuer: process.env.KEYCLOAK_ISSUER!,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, profile, trigger, account }) {
      if (account?.id_token) {
        token.idToken = account.id_token;
      }

      if (profile) {
        const user = await upsertUserFromProfile({
          sub: profile.sub ?? undefined,
          email: typeof profile.email === "string" ? profile.email : null,
          name: typeof profile.name === "string" ? profile.name : null,
        });
        if (user) {
          token.id = user.id;
          token.role = user.role;
          token.isInternal = user.isInternal;
          token.keycloakId = user.keycloakId;
          token.email = user.email;

          void logEvent({
            level: "info",
            category: "auth",
            message: "Đăng nhập SSO thành công",
            userId: user.id,
            email: user.email,
            metadata: { role: user.role, isInternal: user.isInternal },
          });
        }
      }

      if (trigger === "update" && token.id && token.email) {
        const access = await resolveUserAccess(String(token.email));
        const dbUser = await prisma.user.findUnique({
          where: { id: String(token.id) },
        });
        if (dbUser) {
          const role = isSuperAdminEmail(String(token.email))
            ? "SUPER_ADMIN"
            : mergeRole(dbUser.role, access.role);
          token.role = role;
          token.isInternal = access.isInternal || isAdminRole(role);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.isInternal = Boolean(token.isInternal);
      }
      return session;
    },
  },
});

export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireAuth();
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function requireSuperAdmin() {
  const session = await requireAuth();
  if (session.user.role !== "SUPER_ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function requireInternal() {
  const session = await requireAuth();
  if (!session.user.isInternal && !isAdminRole(session.user.role)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}
