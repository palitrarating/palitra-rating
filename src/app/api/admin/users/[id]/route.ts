import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { hashSecret } from "@/lib/auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  login: z.string().trim().min(1).optional(),
  password: z.string().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
  firstName: z.string().trim().min(1).optional(),
  middleName: z.string().trim().optional(),
  role: z.enum(["employee", "director", "admin"]).optional(),
  positionId: z.string().uuid().nullable().optional(),
});

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const current = db
    .prepare(`SELECT id, login FROM users WHERE id = ? LIMIT 1`)
    .get(id) as { id: string; login: string } | undefined;
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (parsed.data.positionId) {
    const pos = db.prepare(`SELECT id FROM positions WHERE id = ? LIMIT 1`).get(parsed.data.positionId) as { id: string } | undefined;
    if (!pos) return NextResponse.json({ error: "position_not_found" }, { status: 404 });
  }

  const nextPasswordHash = parsed.data.password ? await hashSecret(parsed.data.password) : null;

  try {
    db.prepare(
      `UPDATE users
       SET login = COALESCE(?, login),
           passwordHash = COALESCE(?, passwordHash),
           lastName = COALESCE(?, lastName),
           firstName = COALESCE(?, firstName),
           middleName = CASE WHEN ? IS NULL THEN middleName ELSE ? END,
           role = COALESCE(?, role),
           positionId = CASE WHEN ? IS NULL THEN positionId ELSE ? END,
           updatedAt = ?
       WHERE id = ?`
    ).run(
      parsed.data.login ?? null,
      nextPasswordHash,
      parsed.data.lastName ?? null,
      parsed.data.firstName ?? null,
      parsed.data.middleName === undefined ? null : parsed.data.middleName,
      parsed.data.middleName === undefined ? null : parsed.data.middleName || null,
      parsed.data.role ?? null,
      parsed.data.positionId === undefined ? null : parsed.data.positionId,
      parsed.data.positionId === undefined ? null : parsed.data.positionId,
      Date.now(),
      id
    );
  } catch {
    return NextResponse.json({ error: "update_failed" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "user_update",
    entityType: "user",
    entityId: id,
    details: parsed.data,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const exists = db.prepare(`SELECT id FROM users WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
  writeAuditLog({
    actorUserId: auth.id,
    actionType: "user_delete",
    entityType: "user",
    entityId: id,
    details: { method: req.method },
  });

  return NextResponse.json({ ok: true });
}
