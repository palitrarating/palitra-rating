import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";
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

  const employeeRanking = db
    .prepare(
      `SELECT u.id, u.lastName, u.firstName, u.middleName,
              p.name as positionName,
              AVG(CAST(f.score AS REAL)) as avgScore,
              COUNT(f.id) as totalFeedbackCount,
              SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveFeedbackCount,
              SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeFeedbackCount
       FROM users u
       LEFT JOIN positions p ON p.id = u.positionId
       LEFT JOIN feedback f ON f.targetUserId = u.id AND f.createdAt >= ?
       WHERE u.role = 'employee'
       GROUP BY u.id
       ORDER BY avgScore DESC, positiveFeedbackCount DESC,
                (COALESCE(positiveFeedbackCount, 0) - COALESCE(negativeFeedbackCount, 0)) DESC,
                u.lastName ASC, u.firstName ASC`
    )
    .all(fromMs) as {
    id: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    positionName: string | null;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number | null;
    negativeFeedbackCount: number | null;
  }[];

  const latestFeedback = db
    .prepare(
      `SELECT f.id, f.requestNumber, f.score, f.comment, f.createdAt,
              au.id as authorUserId, au.lastName as authorLastName, au.firstName as authorFirstName, au.middleName as authorMiddleName,
              tu.id as targetUserId, tu.lastName as targetLastName, tu.firstName as targetFirstName, tu.middleName as targetMiddleName
       FROM feedback f
       JOIN users au ON au.id = f.authorUserId
       JOIN users tu ON tu.id = f.targetUserId
       WHERE tu.role = 'employee'
         AND f.createdAt >= ?
       ORDER BY f.createdAt DESC
       LIMIT 50`
    )
    .all(fromMs) as Array<{
    id: string;
    requestNumber: string;
    score: number;
    comment: string | null;
    createdAt: number;
    authorUserId: string;
    authorLastName: string;
    authorFirstName: string;
    authorMiddleName: string | null;
    targetUserId: string;
    targetLastName: string;
    targetFirstName: string;
    targetMiddleName: string | null;
  }>;

  const positionRanking = db
    .prepare(
      `SELECT p.id, p.name,
              AVG(CAST(f.score AS REAL)) as avgScore,
              COUNT(f.id) as totalFeedbackCount,
              SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveFeedbackCount,
              SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeFeedbackCount
       FROM positions p
       JOIN users u ON u.positionId = p.id AND u.role = 'employee'
       LEFT JOIN feedback f ON f.targetUserId = u.id AND f.createdAt >= ?
       GROUP BY p.id
       ORDER BY avgScore DESC, positiveFeedbackCount DESC, p.name ASC`
    )
    .all(fromMs) as Array<{
    id: string;
    name: string;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number | null;
    negativeFeedbackCount: number | null;
  }>;

  return NextResponse.json({
    period: { days, fromMs },
    employeeRanking: employeeRanking.map((row) => ({
      ...row,
      fullName: [row.lastName, row.firstName, row.middleName].filter(Boolean).join(" "),
      positiveFeedbackCount: row.positiveFeedbackCount ?? 0,
      negativeFeedbackCount: row.negativeFeedbackCount ?? 0,
    })),
    latestFeedback: latestFeedback.map((row) => ({
      ...row,
      authorFullName: [row.authorLastName, row.authorFirstName, row.authorMiddleName].filter(Boolean).join(" "),
      targetFullName: [row.targetLastName, row.targetFirstName, row.targetMiddleName].filter(Boolean).join(" "),
    })),
    positionRanking: positionRanking.map((row) => ({
      ...row,
      positiveFeedbackCount: row.positiveFeedbackCount ?? 0,
      negativeFeedbackCount: row.negativeFeedbackCount ?? 0,
    })),
  });
}
