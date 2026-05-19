import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { fullName, hashSecret } from "@/lib/auth";
import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const QuerySchema = z.object({
  q: z.string().optional(),
});

const BodySchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(1),
  lastName: z.string().trim().min(1),
  firstName: z.string().trim().min(1),
  middleName: z.string().trim().optional(),
  role: z.enum(["employee", "director", "admin"]),
  positionId: z.string().uuid().nullable().optional(),
});

export async function GET(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ q: url.searchParams.get("q") ?? undefined });
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const q = parsed.data.q?.trim() ?? "";
  const like = `%${q}%`;

  const rows = db
    .prepare(
      `SELECT u.id, u.login, u.lastName, u.firstName, u.middleName, u.role, u.positionId,
              p.name as positionName, u.createdAt, u.updatedAt
       FROM users u
       LEFT JOIN positions p ON p.id = u.positionId
       WHERE ? = ''
          OR u.lastName LIKE ?
          OR u.firstName LIKE ?
          OR COALESCE(u.middleName, '') LIKE ?
          OR u.login LIKE ?
          OR COALESCE(p.name, '') LIKE ?
          OR u.role LIKE ?
       ORDER BY u.lastName ASC, u.firstName ASC`
    )
    .all(q, like, like, like, like, like, like) as Array<{
    id: string;
    login: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    role: "employee" | "director" | "admin";
    positionId: string | null;
    positionName: string | null;
    createdAt: number;
    updatedAt: number;
  }>;

  return NextResponse.json({
    users: rows.map((row) => ({
      ...row,
      fullName: fullName(row),
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  if (parsed.data.positionId) {
    const pos = db
      .prepare(`SELECT id FROM positions WHERE id = ? LIMIT 1`)
      .get(parsed.data.positionId) as { id: string } | undefined;
    if (!pos) {
      return NextResponse.json({ error: "position_not_found" }, { status: 404 });
    }
  }

  const id = crypto.randomUUID();
  const now = Date.now();

  try {
    db.prepare(
      `INSERT INTO users (id, login, passwordHash, lastName, firstName, middleName, role, positionId, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      parsed.data.login,
      await hashSecret(parsed.data.password),
      parsed.data.lastName,
      parsed.data.firstName,
      parsed.data.middleName?.trim() ? parsed.data.middleName.trim() : null,
      parsed.data.role,
      parsed.data.positionId ?? null,
      now,
      now
    );
  } catch {
    return NextResponse.json({ error: "create_failed" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "user_create",
    entityType: "user",
    entityId: id,
    details: {
      login: parsed.data.login,
      role: parsed.data.role,
      positionId: parsed.data.positionId ?? null,
    },
  });

  return NextResponse.json({ ok: true, id });
}
