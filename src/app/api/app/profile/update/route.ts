import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const SESSION_COOKIE = "sessionId";

async function requireUserApi() {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;

  const sessionUser = await getSessionUser(sessionId);
  if (!sessionUser) return null;

  return sessionUser.user;
}

const BodySchema = z.object({
  name: z.string().min(1).max(80),
});

export async function POST(req: Request) {
  const user = await requireUserApi();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const now = Date.now();
  db.prepare(`UPDATE users SET name = ?, updatedAt = ? WHERE id = ?`).run(
    parsed.data.name.trim(),
    now,
    user.id
  );

  return NextResponse.json({ ok: true });
}
