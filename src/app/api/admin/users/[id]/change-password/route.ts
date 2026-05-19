import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";

const BodySchema = z.object({
  newPassword: z.string().min(6),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id: userId } = await params;

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { newPassword } = parsed.data;

  const user = db.prepare(
    `SELECT id, login FROM users WHERE id = ? LIMIT 1`
  ).get(userId) as { id: string; login: string } | undefined;

  if (!user) {
    return NextResponse.json({ error: "user_not_found" }, { status: 404 });
  }

  const newPasswordHash = bcrypt.hashSync(newPassword, 10);
  const now = Date.now();

  db.prepare(
    `UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?`
  ).run(newPasswordHash, now, user.id);

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "password_change_by_admin",
    entityType: "user",
    entityId: user.id,
    details: { targetLogin: user.login },
  });

  return NextResponse.json({ ok: true });
}
