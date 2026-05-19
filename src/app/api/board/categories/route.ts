import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function GET() {
  const auth = await requireApiRole(["admin", "director", "employee"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const categories = db
    .prepare(`SELECT id, name, createdAt, updatedAt FROM board_categories ORDER BY name ASC`)
    .all();
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    db.prepare(`INSERT INTO board_categories (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)`).run(
      id,
      parsed.data.name,
      now,
      now
    );
  } catch {
    return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "board_category_create",
    entityType: "board_category",
    entityId: id,
    details: { name: parsed.data.name },
  });

  return NextResponse.json({ ok: true, id });
}
