import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const ParamsSchema = z.object({
  id: z.string().uuid(),
});

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const raw = await params;
  const parsed = ParamsSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  }

  const row = db
    .prepare(
      `SELECT f.id, f.requestNumber, f.authorUserId, f.targetUserId, f.score, f.comment, f.createdAt, f.updatedAt,
              au.lastName as authorLastName, au.firstName as authorFirstName, au.middleName as authorMiddleName,
              tu.lastName as targetLastName, tu.firstName as targetFirstName, tu.middleName as targetMiddleName
       FROM feedback f
       JOIN users au ON au.id = f.authorUserId
       JOIN users tu ON tu.id = f.targetUserId
       WHERE f.id = ?
       LIMIT 1`
    )
    .get(parsed.data.id) as
    | {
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
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const quickReplies = db
    .prepare(
      `SELECT qr.id, qr.text
       FROM feedback_quick_replies fqr
       JOIN quick_replies qr ON qr.id = fqr.quickReplyId
       WHERE fqr.feedbackId = ?
       ORDER BY qr.text ASC`
    )
    .all(row.id) as Array<{ id: string; text: string }>;

  return NextResponse.json({
    feedback: {
      id: row.id,
      requestNumber: row.requestNumber,
      authorUserId: row.authorUserId,
      targetUserId: row.targetUserId,
      score: row.score,
      comment: row.comment,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      authorFullName: [row.authorLastName, row.authorFirstName, row.authorMiddleName].filter(Boolean).join(" "),
      targetFullName: [row.targetLastName, row.targetFirstName, row.targetMiddleName].filter(Boolean).join(" "),
      quickReplies,
    },
  });
}
