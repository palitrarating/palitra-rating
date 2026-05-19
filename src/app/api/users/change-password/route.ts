import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
});

export async function POST(req: Request) {
  const currentUser = await requireApiUser();
  if (!currentUser) return unauthorizedJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { currentPassword, newPassword } = parsed.data;

  const user = db.prepare(
    `SELECT id, passwordHash FROM users WHERE id = ? LIMIT 1`
  ).get(currentUser.id) as { id: string; passwordHash: string } | undefined;

  if (!user) {
    return NextResponse.json({ error: "user_not_found" }, { status: 404 });
  }

  const passwordMatch = bcrypt.compareSync(currentPassword, user.passwordHash);
  if (!passwordMatch) {
    return NextResponse.json({ error: "invalid_current_password" }, { status: 401 });
  }

  const newPasswordHash = bcrypt.hashSync(newPassword, 10);
  const now = Date.now();

  db.prepare(
    `UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?`
  ).run(newPasswordHash, now, user.id);

  return NextResponse.json({ ok: true });
}
