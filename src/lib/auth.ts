import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "crypto";
import { db } from "@/lib/db";

export type AppRole = "employee" | "admin" | "director";

export type User = {
  id: string;
  login: string;
  passwordHash: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: AppRole;
  positionId: string | null;
  positionName: string | null;
  createdAt: number;
  updatedAt: number;
};

const SESSION_COOKIE = "sessionId";
const SESSION_TTL_DAYS = 30;
const SLIDING_REFRESH_HOURS = 24;

function cookieSecureFlag() {
  const v = (process.env.COOKIE_SECURE ?? "").toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return process.env.NODE_ENV === "production";
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

export async function hashSecret(secret: string) {
  return bcrypt.hash(secret, 10);
}

export async function verifySecret(secret: string, hash: string) {
  return bcrypt.compare(secret, hash);
}

export function newSessionId() {
  return crypto.randomBytes(32).toString("hex");
}

export async function createSession(userId: string) {
  const now = new Date();
  const id = newSessionId();
  const expiresAt = addDays(now, SESSION_TTL_DAYS);

  db.prepare(
    `INSERT INTO sessions (id, userId, createdAt, lastSeenAt, expiresAt)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, userId, now.getTime(), now.getTime(), expiresAt.getTime());

  return { id, expiresAt };
}

export async function deleteSession(sessionId: string) {
  try {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
  } catch {
    // ignore
  }
}

export async function getSessionUser(sessionId: string) {
  const now = new Date();

  const row = db
    .prepare(
      `SELECT
        s.id as sessionId,
        s.userId as sessionUserId,
        s.lastSeenAt as lastSeenAt,
        s.expiresAt as expiresAt,
        u.id as id,
        u.login as login,
        u.passwordHash as passwordHash,
        u.lastName as lastName,
        u.firstName as firstName,
        u.middleName as middleName,
        u.role as role,
        u.positionId as positionId,
        p.name as positionName,
        u.createdAt as createdAt,
        u.updatedAt as updatedAt
      FROM sessions s
      JOIN users u ON u.id = s.userId
      LEFT JOIN positions p ON p.id = u.positionId
      WHERE s.id = ?`
    )
    .get(sessionId) as
    | (User & {
        lastSeenAt: number;
        expiresAt: number;
        sessionId: string;
        sessionUserId: string;
      })
    | undefined;

  if (!row) return null;

  if (row.expiresAt <= now.getTime()) {
    await deleteSession(sessionId);
    return null;
  }

  const refreshAt = addHours(new Date(row.lastSeenAt), SLIDING_REFRESH_HOURS);
  if (refreshAt.getTime() <= now.getTime()) {
    const newExpiresAt = addDays(now, SESSION_TTL_DAYS);
    db.prepare(`UPDATE sessions SET lastSeenAt = ?, expiresAt = ? WHERE id = ?`).run(
      now.getTime(),
      newExpiresAt.getTime(),
      sessionId
    );
    return { user: row, expiresAt: newExpiresAt };
  }

  return { user: row, expiresAt: new Date(row.expiresAt) };
}

export async function setSessionCookie(sessionId: string, expiresAt: Date) {
  const jar = await cookies();
  jar.set({
    name: SESSION_COOKIE,
    value: sessionId,
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecureFlag(),
    expires: expiresAt,
    path: "/",
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecureFlag(),
    expires: new Date(0),
    path: "/",
  });
}

export async function requireUser() {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) redirect("/login");

  const sessionUser = await getSessionUser(sessionId);
  if (!sessionUser) {
    redirect("/login");
  }
  return sessionUser.user;
}

export async function requireRole(roles: AppRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/app");
  return user;
}

export function fullName(user: Pick<User, "lastName" | "firstName" | "middleName">) {
  return [user.lastName, user.firstName, user.middleName].filter(Boolean).join(" ");
}

export function publicUser(user: User) {
  return {
    id: user.id,
    role: user.role,
    login: user.login,
    lastName: user.lastName,
    firstName: user.firstName,
    middleName: user.middleName,
    fullName: fullName(user),
    positionId: user.positionId,
    positionName: user.positionName,
  };
}
