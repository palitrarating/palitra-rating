import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  text: z.string().trim().min(1).max(200),
  sentiment: z.enum(["any", "positive", "negative"]).optional(),
});

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const exists = db.prepare(`SELECT id FROM quick_replies WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  try {
    db.prepare(`UPDATE quick_replies SET text = ?, sentiment = ?, updatedAt = ? WHERE id = ?`).run(
      parsed.data.text,
      parsed.data.sentiment ?? "any",
      Date.now(),
      id
    );
  } catch {
    return NextResponse.json({ error: "duplicate_text" }, { status: 409 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "quick_reply_update",
    entityType: "quick_reply",
    entityId: id,
    details: { text: parsed.data.text, sentiment: parsed.data.sentiment ?? "any" },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const { id } = await params;
  const exists = db.prepare(`SELECT id FROM quick_replies WHERE id = ? LIMIT 1`).get(id) as { id: string } | undefined;
  if (!exists) return NextResponse.json({ error: "not_found" }, { status: 404 });

  db.prepare(`DELETE FROM quick_replies WHERE id = ?`).run(id);
  writeAuditLog({
    actorUserId: auth.id,
    actionType: "quick_reply_delete",
    entityType: "quick_reply",
    entityId: id,
    details: { method: req.method },
  });

  return NextResponse.json({ ok: true });
}
