import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import crypto from "crypto";

function hasTable(name: string) {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1`)
    .get(name) as { name: string } | undefined;
  return !!row;
}

function getTableColumns(table: string) {
  try {
    const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    return new Set(rows.map((r) => r.name));
  } catch {
    return new Set<string>();
  }
}

function ensureBoardDefaults() {
  if (!hasTable("board_categories")) return;
  const count = (db.prepare(`SELECT COUNT(1) as c FROM board_categories`).get() as { c: number } | undefined)?.c ?? 0;
  if (count > 0) return;

  const now = Date.now();
  const stmt = db.prepare(`INSERT INTO board_categories (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)`);
  const tx = db.transaction(() => {
    stmt.run(crypto.randomUUID(), "Ошибка", now, now);
    stmt.run(crypto.randomUUID(), "План", now, now);
    stmt.run(crypto.randomUUID(), "Напоминание", now, now);
  });

  try {
    tx();
  } catch {
    // ignore
  }
}

function ensureProductionAdmin() {
  if (!hasTable("users")) return;

  const adminExists = db.prepare(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`).get();
  if (adminExists) return;

  const now = Date.now();
  const adminLogin = process.env.ADMIN_LOGIN ?? "admin";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";

  const id = crypto.randomUUID();
  const passwordHash = bcrypt.hashSync(adminPassword, 10);

  db.prepare(
    `INSERT INTO users (id, login, passwordHash, lastName, firstName, middleName, role, positionId, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    adminLogin,
    passwordHash,
    "Администратор",
    "Системы",
    null,
    "admin",
    null,
    now,
    now
  );
}

function ensureColumn(table: string, column: string, columnDefSql: string) {
  const cols = getTableColumns(table);
  if (cols.has(column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${columnDefSql};`);
}


function getDbPath() {
  if (process.env.SQLITE_PATH) return process.env.SQLITE_PATH;

  // Keep the DB out of the project root to avoid Turbopack trying to read locked WAL/SHM files on Windows.
  const dir = path.join(process.cwd(), ".data");
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // ignore
  }
  return path.join(dir, "dev.db");
}

declare global {
  // eslint-disable-next-line no-var
  var __db: Database.Database | undefined;
}

export const db: Database.Database =
  global.__db ?? new Database(getDbPath(), { fileMustExist: false });

if (process.env.NODE_ENV !== "production") {
  global.__db = db;
}

export function resetDbSchema() {
  db.exec(`
    DROP TABLE IF EXISTS feedback_quick_replies;
    DROP TABLE IF EXISTS audit_logs;
    DROP TABLE IF EXISTS feedback;
    DROP TABLE IF EXISTS quick_replies;
    DROP TABLE IF EXISTS rating_highlights;
    DROP TABLE IF EXISTS ratings;
    DROP TABLE IF EXISTS quick_tags;
    DROP TABLE IF EXISTS request_participants;
    DROP TABLE IF EXISTS requests;
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS positions;
  `);
}

export function initDb() {
  // WAL creates *.db-wal / *.db-shm which can be locked on Windows and crash Turbopack file reads.
  db.pragma(process.env.NODE_ENV === "production" ? "journal_mode = WAL" : "journal_mode = DELETE");
  db.pragma("foreign_keys = ON");

  if (process.env.RESET_DB === "true") {
    resetDbSchema();
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS positions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      lastName TEXT NOT NULL,
      firstName TEXT NOT NULL,
      middleName TEXT,
      role TEXT NOT NULL CHECK(role IN ('admin', 'director', 'employee')),
      positionId TEXT,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY(positionId) REFERENCES positions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      lastSeenAt INTEGER NOT NULL,
      expiresAt INTEGER NOT NULL,
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_userId ON sessions(userId);
    CREATE INDEX IF NOT EXISTS idx_sessions_expiresAt ON sessions(expiresAt);

    CREATE TABLE IF NOT EXISTS quick_replies (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL UNIQUE,
      sentiment TEXT NOT NULL DEFAULT 'any',
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      requestNumber TEXT NOT NULL,
      authorUserId TEXT NOT NULL,
      targetUserId TEXT NOT NULL,
      score INTEGER NOT NULL CHECK(score IN (1, 2, 3, 4, 5)),
      comment TEXT,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      UNIQUE(authorUserId, targetUserId, requestNumber),
      FOREIGN KEY(authorUserId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(targetUserId) REFERENCES users(id) ON DELETE CASCADE,
      CHECK(authorUserId <> targetUserId)
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_authorUserId ON feedback(authorUserId);
    CREATE INDEX IF NOT EXISTS idx_feedback_targetUserId ON feedback(targetUserId);
    CREATE INDEX IF NOT EXISTS idx_feedback_createdAt ON feedback(createdAt);

    CREATE TABLE IF NOT EXISTS feedback_quick_replies (
      feedbackId TEXT NOT NULL,
      quickReplyId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      PRIMARY KEY (feedbackId, quickReplyId),
      FOREIGN KEY(feedbackId) REFERENCES feedback(id) ON DELETE CASCADE,
      FOREIGN KEY(quickReplyId) REFERENCES quick_replies(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_quick_replies_quickReplyId ON feedback_quick_replies(quickReplyId);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actorUserId TEXT NOT NULL,
      actionType TEXT NOT NULL,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL,
      detailsJson TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY(actorUserId) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_actorUserId ON audit_logs(actorUserId);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_createdAt ON audit_logs(createdAt);

    CREATE TABLE IF NOT EXISTS board_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS board_posts (
      id TEXT PRIMARY KEY,
      authorUserId TEXT NOT NULL,
      categoryId TEXT NOT NULL,
      text TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY(authorUserId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(categoryId) REFERENCES board_categories(id) ON DELETE RESTRICT
    );
    CREATE INDEX IF NOT EXISTS idx_board_posts_authorUserId ON board_posts(authorUserId);
    CREATE INDEX IF NOT EXISTS idx_board_posts_createdAt ON board_posts(createdAt);

    CREATE TABLE IF NOT EXISTS board_post_targets (
      postId TEXT NOT NULL,
      positionId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      PRIMARY KEY (postId, positionId),
      FOREIGN KEY(postId) REFERENCES board_posts(id) ON DELETE CASCADE,
      FOREIGN KEY(positionId) REFERENCES positions(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_board_post_targets_positionId ON board_post_targets(positionId);

    CREATE TABLE IF NOT EXISTS board_post_views (
      userId TEXT NOT NULL,
      postId TEXT NOT NULL,
      firstSeenAt INTEGER NOT NULL,
      PRIMARY KEY (userId, postId),
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(postId) REFERENCES board_posts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_board_post_views_postId ON board_post_views(postId);

    CREATE TABLE IF NOT EXISTS registration_requests (
      id TEXT PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      lastName TEXT NOT NULL,
      firstName TEXT NOT NULL,
      middleName TEXT,
      role TEXT NOT NULL CHECK(role IN ('employee', 'director')),
      positionId TEXT,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY(positionId) REFERENCES positions(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_registration_requests_status ON registration_requests(status);
  `);

  ensureBoardDefaults();
  ensureProductionAdmin();

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_positionId ON users(positionId);
    CREATE INDEX IF NOT EXISTS idx_users_name_parts ON users(lastName, firstName, middleName);
  `);
}

// Initialize on import
initDb();
