import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const QuerySchema = z.object({
  days: z.coerce.number().int().min(0).max(365).optional(),
});

export async function GET(req: Request) {
  const auth = await requireApiRole(["director"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({ days: url.searchParams.get("days") ?? undefined });
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const days = parsed.data.days ?? 30;
  const fromMs = days === 0 ? 0 : Date.now() - days * 24 * 60 * 60 * 1000;

  const userId = auth.id;

  const rows = db
    .prepare(
      `SELECT f.id, f.requestNumber, f.score, f.comment, f.createdAt, f.updatedAt,
              f.authorUserId, f.targetUserId,
              tu.lastName as targetLastName, tu.firstName as targetFirstName, tu.middleName as targetMiddleName
       FROM feedback f
       JOIN users tu ON tu.id = f.targetUserId
       WHERE f.authorUserId = ?
         AND f.createdAt >= ?
       ORDER BY f.createdAt DESC
       LIMIT 200`
    )
    .all(userId, fromMs) as Array<{
    id: string;
    requestNumber: string;
    score: number;
    comment: string | null;
    createdAt: number;
    updatedAt: number;
    authorUserId: string;
    targetUserId: string;
    targetLastName: string;
    targetFirstName: string;
    targetMiddleName: string | null;
  }>;

  const avgRow = db
    .prepare(
      `SELECT AVG(CAST(f.score AS REAL)) as avgScore,
              COUNT(f.id) as feedbackCount
       FROM feedback f
       WHERE f.authorUserId = ?
         AND f.createdAt >= ?`
    )
    .get(userId, fromMs) as { avgScore: number | null; feedbackCount: number };

  return NextResponse.json({
    period: { days, fromMs },
    user: { id: auth.id, role: auth.role },
    overall: {
      avgScore: avgRow?.avgScore ?? null,
      feedbackCount: avgRow?.feedbackCount ?? 0,
    },
    feedback: rows.map((row) => ({
      ...row,
      targetFullName: [row.targetLastName, row.targetFirstName, row.targetMiddleName].filter(Boolean).join(" "),
    })),
  });
}
