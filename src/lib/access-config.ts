import { readFileSync } from "node:fs";
import path from "node:path";

export interface AccessConfig {
  superAdminEmails: string[];
  adminEmails: string[];
}

function parseEmailList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function loadFileConfig(): Partial<AccessConfig> {
  const configPath =
    process.env.ACCESS_CONFIG_PATH ??
    path.join(process.cwd(), "access.config.json");

  try {
    const raw = readFileSync(configPath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AccessConfig>;
    return {
      superAdminEmails: Array.isArray(parsed.superAdminEmails)
        ? parsed.superAdminEmails.map((e) => String(e).trim().toLowerCase())
        : [],
      adminEmails: Array.isArray(parsed.adminEmails)
        ? parsed.adminEmails.map((e) => String(e).trim().toLowerCase())
        : [],
    };
  } catch {
    return {};
  }
}

let cachedConfig: AccessConfig | null = null;

/** Cấu hình super admin / admin từ env (ưu tiên) hoặc file JSON khi build Docker. */
export function getAccessConfig(): AccessConfig {
  if (cachedConfig) return cachedConfig;

  const fileConfig = loadFileConfig();

  const envSuper = parseEmailList(process.env.SUPER_ADMIN_EMAILS);
  const envAdmin = parseEmailList(process.env.ADMIN_EMAILS);

  cachedConfig = {
    superAdminEmails:
      envSuper.length > 0 ? envSuper : (fileConfig.superAdminEmails ?? []),
    adminEmails: envAdmin.length > 0 ? envAdmin : (fileConfig.adminEmails ?? []),
  };

  return cachedConfig;
}

export function isSuperAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return getAccessConfig().superAdminEmails.includes(normalized);
}

export function isBootstrapAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const config = getAccessConfig();
  return (
    config.superAdminEmails.includes(normalized) ||
    config.adminEmails.includes(normalized)
  );
}
