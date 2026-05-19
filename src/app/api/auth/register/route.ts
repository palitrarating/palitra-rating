import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

const BodySchema = z.object({
  login: z.string().min(3).max(50),
  password: z.string().min(6),
  lastName: z.string().min(1).max(100),
  firstName: z.string().min(1).max(100),
  middleName: z.string().max(100).optional(),
  role: z.enum(["employee", "director"]),
  positionId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { login, password, lastName, firstName, middleName, role, positionId } = parsed.data;

  const existingUser = db.prepare(`SELECT 1 FROM users WHERE login = ? LIMIT 1`).get(login);
  if (existingUser) {
    return NextResponse.json({ error: "login_exists" }, { status: 409 });
  }

  const existingRequest = db.prepare(`SELECT 1 FROM registration_requests WHERE login = ? LIMIT 1`).get(login);
  if (existingRequest) {
    return NextResponse.json({ error: "request_exists" }, { status: 409 });
  }

  if (positionId) {
    const position = db.prepare(`SELECT 1 FROM positions WHERE id = ? LIMIT 1`).get(positionId);
    if (!position) {
      return NextResponse.json({ error: "position_not_found" }, { status: 404 });
    }
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    db.prepare(
      `INSERT INTO registration_requests (id, login, passwordHash, lastName, firstName, middleName, role, positionId, status, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      id,
      login,
      passwordHash,
      lastName,
      firstName,
      middleName || null,
      role,
      positionId || null,
      now,
      now
    );
  } catch (e) {
    return NextResponse.json({ error: "database_error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Заявка на регистрацию отправлена. Ожидайте подтверждения от администратора." });
}
