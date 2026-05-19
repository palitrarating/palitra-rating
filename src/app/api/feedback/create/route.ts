import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { findDuplicateFeedback, newEntityId, normalizeRequestNumber, setFeedbackQuickReplies } from "@/lib/feedback";
import { canReceiveFeedback, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  targetUserId: z.string().uuid(),
  requestNumber: z.string().min(1),
  score: z.number().int().min(1).max(5),
  comment: z.string().optional(),
  quickReplyIds: z.array(z.string().uuid()).optional(),
});

export async function POST(req: Request) {
  const currentUser = await requireApiUser();
  if (!currentUser) return unauthorizedJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const requestNumber = normalizeRequestNumber(parsed.data.requestNumber);
  if (!requestNumber) return NextResponse.json({ error: "request_number_required" }, { status: 400 });
  if (currentUser.id === parsed.data.targetUserId) {
    return NextResponse.json({ error: "self_feedback_forbidden" }, { status: 400 });
  }

  const targetUser = db
    .prepare(`SELECT id, role FROM users WHERE id = ? LIMIT 1`)
    .get(parsed.data.targetUserId) as { id: string; role: "employee" | "director" | "admin" } | undefined;
  if (!targetUser) return NextResponse.json({ error: "target_not_found" }, { status: 404 });
  if (!canReceiveFeedback(targetUser.role)) {
    return NextResponse.json({ error: "target_role_not_allowed" }, { status: 400 });
  }

  const duplicate = findDuplicateFeedback({
    authorUserId: currentUser.id,
    targetUserId: parsed.data.targetUserId,
    requestNumber,
  });
  if (duplicate) return NextResponse.json({ error: "duplicate_feedback" }, { status: 409 });

  const quickReplyIds = [...new Set(parsed.data.quickReplyIds ?? [])];
  if (quickReplyIds.length) {
    const existing = db
      .prepare(`SELECT id FROM quick_replies WHERE id IN (${quickReplyIds.map(() => "?").join(",")})`)
      .all(...quickReplyIds) as Array<{ id: string }>;
    if (existing.length !== quickReplyIds.length) {
      return NextResponse.json({ error: "invalid_quick_replies" }, { status: 400 });
    }
  }

  const id = newEntityId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO feedback (id, requestNumber, authorUserId, targetUserId, score, comment, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    requestNumber,
    currentUser.id,
    parsed.data.targetUserId,
    parsed.data.score,
    parsed.data.comment?.trim() ? parsed.data.comment.trim() : null,
    now,
    now
  );
  setFeedbackQuickReplies(id, quickReplyIds);

  return NextResponse.json({ ok: true, id });
}
