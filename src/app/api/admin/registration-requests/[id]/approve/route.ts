import crypto from "crypto";
import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id: requestId } = await params;

  const request = db.prepare(`
    SELECT id, login, passwordHash, lastName, firstName, middleName, role, positionId
    FROM registration_requests
    WHERE id = ? AND status = 'pending'
    LIMIT 1
  `).get(requestId) as {
    id: string;
    login: string;
    passwordHash: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    role: "employee" | "director";
    positionId: string | null;
  } | undefined;

  if (!request) {
    return NextResponse.json({ error: "request_not_found" }, { status: 404 });
  }

  const now = Date.now();
  const userId = crypto.randomUUID();

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO users (id, login, passwordHash, lastName, firstName, middleName, role, positionId, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      request.login,
      request.passwordHash,
      request.lastName,
      request.firstName,
      request.middleName,
      request.role,
      request.positionId,
      now,
      now
    );

    db.prepare(`
      UPDATE registration_requests
      SET status = 'approved', updatedAt = ?
      WHERE id = ?
    `).run(now, requestId);

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    return NextResponse.json({ error: "database_error" }, { status: 500 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "registration_approve",
    entityType: "registration_request",
    entityId: requestId,
    details: { userId, login: request.login, role: request.role },
  });

  return NextResponse.json({ ok: true, userId });
}
