#!/usr/bin/env node
/**
 * Chuyển dữ liệu từ SQLite (dev.db) sang PostgreSQL.
 *
 * Cách chạy (sau khi đã `prisma migrate deploy` trên PostgreSQL đích):
 *   DATABASE_URL="postgresql://share_file:...@localhost:5433/share_file" \
 *     node scripts/migrate-sqlite-to-postgres.mjs [đường-dẫn-dev.db]
 *
 * - Giữ nguyên id (cuid) và mọi giá trị — chỉ convert kiểu theo declared type.
 * - Idempotent: ON CONFLICT ("id") DO NOTHING → chạy lại không nhân bản dữ liệu.
 */
import { config } from "dotenv";
import Database from "better-sqlite3";
import pg from "pg";

config();

const sqlitePath = process.argv[2] ?? "./dev.db";
const databaseUrl = process.env.DATABASE_URL ?? "";

if (!databaseUrl.startsWith("postgres")) {
  console.error("DATABASE_URL phải là chuỗi kết nối PostgreSQL (postgresql://...)");
  process.exit(1);
}

// Thứ tự theo FK: cha trước, con sau
const TABLES = [
  "User",
  "InternalAccessRule",
  "Repository",
  "Folder",
  "RepositoryShareRule",
  "Document",
  "ShareLink",
  "AppEvent",
];

const sqlite = new Database(sqlitePath, { readonly: true });
const pool = new pg.Pool({ connectionString: databaseUrl });

function columnKinds(table) {
  // PRAGMA table_info: name + declared type (DATETIME / BOOLEAN / TEXT / INTEGER)
  const kinds = {};
  for (const col of sqlite.pragma(`table_info("${table}")`)) {
    kinds[col.name] = String(col.type).toUpperCase();
  }
  return kinds;
}

function convertValue(kind, value) {
  if (value === null || value === undefined) return null;
  if (kind === "DATETIME" || kind === "TIMESTAMP") return new Date(value);
  if (kind === "BOOLEAN") return Boolean(value);
  return value;
}

const summary = [];

try {
  for (const table of TABLES) {
    const kinds = columnKinds(table);
    const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
    let inserted = 0;

    for (const row of rows) {
      const columns = Object.keys(row);
      const values = columns.map((col) => convertValue(kinds[col], row[col]));
      const placeholders = columns.map((_, i) => `$${i + 1}`);
      const columnList = columns.map((col) => `"${col}"`).join(", ");
      const sql = `INSERT INTO "${table}" (${columnList}) VALUES (${placeholders.join(", ")}) ON CONFLICT ("id") DO NOTHING`;
      const result = await pool.query(sql, values);
      inserted += result.rowCount ?? 0;
    }

    summary.push({ table, sqliteCount: rows.length, inserted });
  }

  // Đối chiếu số bản ghi SQLite vs PostgreSQL sau khi ghi
  let mismatched = false;
  console.table(summary.map((s) => ({ ...s })));
  for (const { table, sqliteCount } of summary) {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
    const pgCount = rows[0].count;
    const status = pgCount === sqliteCount ? "OK" : "MISMATCH";
    if (pgCount !== sqliteCount) mismatched = true;
    console.log(`${table}: sqlite=${sqliteCount} postgres=${pgCount} ${status}`);
  }
  process.exitCode = mismatched ? 1 : 0;
} finally {
  await pool.end();
  sqlite.close();
}
