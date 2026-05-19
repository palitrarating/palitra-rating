import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { canEditFeedback } from "@/lib/feedback";
import { unauthorizedJson } from "@/lib/permissions";

const QuerySchema = z.object({
  days: z.coerce.number().int().min(0).max(365).optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await requireApiUser();
  if (!currentUser) return unauthorizedJson();

  const { id } = await params;
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ days: url.searchParams.get("days") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "invalid_query" }, { status: 400 });

  const days = parsed.data.days ?? 30;
  const fromMs = days === 0 ? 0 : Date.now() - days * 24 * 60 * 60 * 1000;

  const rows = db
    .prepare(
      `SELECT f.id, f.requestNumber, f.authorUserId, f.targetUserId, f.score, f.comment, f.createdAt, f.updatedAt,
              au.lastName as authorLastName, au.firstName as authorFirstName, au.middleName as authorMiddleName,
              tu.lastName as targetLastName, tu.firstName as targetFirstName, tu.middleName as targetMiddleName
       FROM feedback f
       JOIN users au ON au.id = f.authorUserId
       JOIN users tu ON tu.id = f.targetUserId
       WHERE f.targetUserId = ?
         AND f.createdAt >= ?
       ORDER BY f.createdAt DESC`
    )
    .all(id, fromMs) as Array<{
      id: string;
      requestNumber: string;
      authorUserId: string;
      targetUserId: string;
      score: number;
      comment: string | null;
      createdAt: number;
      updatedAt: number;
      authorLastName: string;
      authorFirstName: string;
      authorMiddleName: string | null;
      targetLastName: string;
      targetFirstName: string;
      targetMiddleName: string | null;
    }>;

  const quickReplyRows = db
    .prepare(
      `SELECT fqr.feedbackId, qr.id, qr.text
       FROM feedback_quick_replies fqr
       JOIN quick_replies qr ON qr.id = fqr.quickReplyId
       WHERE fqr.feedbackId IN (SELECT id FROM feedback WHERE targetUserId = ? AND createdAt >= ?)
       ORDER BY qr.text ASC`
    )
    .all(id, fromMs) as Array<{ feedbackId: string; id: string; text: string }>;

  const quickRepliesByFeedback = new Map<string, Array<{ id: string; text: string }>>();
  for (const row of quickReplyRows) {
    quickRepliesByFeedback.set(row.feedbackId, [...(quickRepliesByFeedback.get(row.feedbackId) ?? []), { id: row.id, text: row.text }]);
  }

  return NextResponse.json({
    period: { days, fromMs },
    feedback: rows.map((row) => ({
      ...row,
      authorFullName: [row.authorLastName, row.authorFirstName, row.authorMiddleName].filter(Boolean).join(" "),
      targetFullName: [row.targetLastName, row.targetFirstName, row.targetMiddleName].filter(Boolean).join(" "),
      quickReplies: quickRepliesByFeedback.get(row.id) ?? [],
      canCurrentUserEdit: row.authorUserId === currentUser.id && canEditFeedback(row.createdAt),
      isOwnFeedback: row.authorUserId === currentUser.id,
    })),
  });
}
