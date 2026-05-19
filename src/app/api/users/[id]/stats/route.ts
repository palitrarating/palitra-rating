import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiUser } from "@/lib/api-auth";
import { fullName } from "@/lib/auth";
import { db } from "@/lib/db";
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

  const user = db
    .prepare(
      `SELECT u.id, u.login, u.lastName, u.firstName, u.middleName, u.role, u.positionId,
              p.name as positionName, u.createdAt, u.updatedAt
       FROM users u
       LEFT JOIN positions p ON p.id = u.positionId
       WHERE u.id = ?
       LIMIT 1`
    )
    .get(id) as
    | {
        id: string;
        login: string;
        lastName: string;
        firstName: string;
        middleName: string | null;
        role: string;
        positionId: string | null;
        positionName: string | null;
        createdAt: number;
        updatedAt: number;
      }
    | undefined;

  if (!user) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const stats = db
    .prepare(
      `SELECT
          COUNT(f.id) as totalFeedbackCount,
          SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveFeedbackCount,
          SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeFeedbackCount,
          AVG(CAST(f.score AS REAL)) as avgScore
       FROM feedback f
       WHERE f.targetUserId = ?
         AND f.createdAt >= ?`
    )
    .get(id, fromMs) as {
      totalFeedbackCount: number | null;
      positiveFeedbackCount: number | null;
      negativeFeedbackCount: number | null;
      avgScore: number | null;
    };

  return NextResponse.json({
    period: { days, fromMs },
    user: { ...user, fullName: fullName(user) },
    stats: {
      totalFeedbackCount: stats?.totalFeedbackCount ?? 0,
      positiveFeedbackCount: stats?.positiveFeedbackCount ?? 0,
      negativeFeedbackCount: stats?.negativeFeedbackCount ?? 0,
      avgScore: stats?.avgScore ?? null,
    },
  });
}
