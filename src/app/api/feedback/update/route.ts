import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { canEditFeedback, setFeedbackQuickReplies } from "@/lib/feedback";
import { unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  feedbackId: z.string().uuid(),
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

  const feedback = db
    .prepare(`SELECT id, authorUserId, createdAt FROM feedback WHERE id = ? LIMIT 1`)
    .get(parsed.data.feedbackId) as { id: string; authorUserId: string; createdAt: number } | undefined;
  if (!feedback) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (feedback.authorUserId !== currentUser.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!canEditFeedback(feedback.createdAt)) {
    return NextResponse.json({ error: "edit_window_expired" }, { status: 403 });
  }

  const quickReplyIds = [...new Set(parsed.data.quickReplyIds ?? [])];
  if (quickReplyIds.length) {
    const existing = db
      .prepare(`SELECT id FROM quick_replies WHERE id IN (${quickReplyIds.map(() => "?").join(",")})`)
      .all(...quickReplyIds) as Array<{ id: string }>;
    if (existing.length !== quickReplyIds.length) {
      return NextResponse.json({ error: "invalid_quick_replies" }, { status: 400 });
    }
  }

  db.prepare(
    `UPDATE feedback
     SET score = ?, comment = ?, updatedAt = ?
     WHERE id = ?`
  ).run(
    parsed.data.score,
    parsed.data.comment?.trim() ? parsed.data.comment.trim() : null,
    Date.now(),
    parsed.data.feedbackId
  );
  setFeedbackQuickReplies(parsed.data.feedbackId, quickReplyIds);
  writeAuditLog({
    actorUserId: currentUser.id,
    actionType: "feedback_update",
    entityType: "feedback",
    entityId: parsed.data.feedbackId,
    details: { score: parsed.data.score, quickReplyIds },
  });

  return NextResponse.json({ ok: true });
}
