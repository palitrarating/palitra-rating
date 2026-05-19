import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  feedbackId: z.string().uuid(),
  reason: z.string().trim().min(3),
});

export async function POST(req: Request) {
  const auth = await requireApiRole(["admin", "director"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const row = db
    .prepare(`SELECT id FROM feedback WHERE id = ? LIMIT 1`)
    .get(parsed.data.feedbackId) as { id: string } | undefined;
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });

  db.prepare(`DELETE FROM feedback WHERE id = ?`).run(parsed.data.feedbackId);
  writeAuditLog({
    actorUserId: auth.id,
    actionType: "feedback_delete",
    entityType: "feedback",
    entityId: parsed.data.feedbackId,
    details: { reason: parsed.data.reason },
  });

  return NextResponse.json({ ok: true });
}
