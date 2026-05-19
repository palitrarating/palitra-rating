import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  clearSessionCookie,
  createSession,
  setSessionCookie,
  verifySecret,
} from "@/lib/auth";

const BodySchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { login, password } = parsed.data;

  const user = db
    .prepare(
      `SELECT id, passwordHash
       FROM users
       WHERE login = ?`
    )
    .get(login) as { id: string; passwordHash: string | null } | undefined;

  if (!user?.passwordHash) {
    await clearSessionCookie();
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  const ok = await verifySecret(password, user.passwordHash);
  if (!ok) {
    await clearSessionCookie();
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  const roleRow = db
    .prepare(
      `SELECT role
       FROM users
       WHERE id = ?
       LIMIT 1`
    )
    .get(user.id) as { role: string | null } | undefined;

  const { id: sessionId, expiresAt } = await createSession(user.id);
  await setSessionCookie(sessionId, expiresAt);

  return NextResponse.json({ ok: true, role: roleRow?.role ?? null });
}
