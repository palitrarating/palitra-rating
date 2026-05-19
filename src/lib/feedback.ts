import crypto from "crypto";

import { db } from "@/lib/db";

export const FEEDBACK_EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function nowMs() {
  return Date.now();
}

export function newEntityId() {
  return crypto.randomUUID();
}

export function normalizeRequestNumber(value: string) {
  return value.trim();
}

export function canEditFeedback(createdAt: number, atMs = nowMs()) {
  return atMs - createdAt <= FEEDBACK_EDIT_WINDOW_MS;
}

export function isPositiveScore(score: number) {
  return score >= 4;
}

export function isNegativeScore(score: number) {
  return score <= 3;
}

export function findDuplicateFeedback(input: {
  authorUserId: string;
  targetUserId: string;
  requestNumber: string;
}) {
  return db
    .prepare(
      `SELECT id
       FROM feedback
       WHERE authorUserId = ?
         AND targetUserId = ?
         AND requestNumber = ?
       LIMIT 1`
    )
    .get(input.authorUserId, input.targetUserId, input.requestNumber) as { id: string } | undefined;
}

export function setFeedbackQuickReplies(feedbackId: string, quickReplyIds: string[]) {
  db.prepare(`DELETE FROM feedback_quick_replies WHERE feedbackId = ?`).run(feedbackId);
  if (!quickReplyIds.length) return;
  const stmt = db.prepare(
    `INSERT INTO feedback_quick_replies (feedbackId, quickReplyId, createdAt)
     VALUES (?, ?, ?)`
  );
  const now = nowMs();
  for (const quickReplyId of quickReplyIds) {
    stmt.run(feedbackId, quickReplyId, now);
  }
}
