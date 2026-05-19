import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const exists = db.prepare(`SELECT id FROM board_categories WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  try {
    db.prepare(`UPDATE board_categories SET name = ?, updatedAt = ? WHERE id = ?`).run(parsed.data.name, Date.now(), id);
  } catch {
    return NextResponse.json({ error: "duplicate_name" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "board_category_update",
    entityType: "board_category",
    entityId: id,
    details: { name: parsed.data.name },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const exists = db.prepare(`SELECT id FROM board_categories WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const used = db.prepare(`SELECT id FROM board_posts WHERE categoryId = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (used) return NextResponse.json({ error: "category_in_use" }, { status: 409 });

  db.prepare(`DELETE FROM board_categories WHERE id = ?`).run(id);

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "board_category_delete",
    entityType: "board_category",
    entityId: id,
    details: { method: req.method },
  });

  return NextResponse.json({ ok: true });
}
