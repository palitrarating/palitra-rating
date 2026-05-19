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
    SELECT id, login, role
    FROM registration_requests
    WHERE id = ? AND status = 'pending'
    LIMIT 1
  `).get(requestId) as {
    id: string;
    login: string;
    role: "employee" | "director";
  } | undefined;

  if (!request) {
    return NextResponse.json({ error: "request_not_found" }, { status: 404 });
  }

  const now = Date.now();

  db.prepare(`
    UPDATE registration_requests
    SET status = 'rejected', updatedAt = ?
    WHERE id = ?
  `).run(now, requestId);

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "registration_reject",
    entityType: "registration_request",
    entityId: requestId,
    details: { login: request.login, role: request.role },
  });

  return NextResponse.json({ ok: true });
}
