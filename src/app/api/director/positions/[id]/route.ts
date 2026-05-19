import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const ParamsSchema = z.object({
  id: z.string().uuid(),
});

const QuerySchema = z.object({
  days: z.coerce.number().int().min(0).max(365).optional(),
  sort: z.enum(["asc", "desc"]).optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(["director"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const rawParams = await params;
  const parsedParams = ParamsSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  }

  const url = new URL(req.url);
  const parsedQuery = QuerySchema.safeParse({
    days: url.searchParams.get("days") ?? undefined,
    sort: url.searchParams.get("sort") ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const days = parsedQuery.data.days ?? 30;
  const fromMs = days === 0 ? 0 : Date.now() - days * 24 * 60 * 60 * 1000;
  const sort = parsedQuery.data.sort ?? "desc";

  const position = db
    .prepare(`SELECT id, name FROM positions WHERE id = ? LIMIT 1`)
    .get(parsedParams.data.id) as { id: string; name: string } | undefined;

  if (!position) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const employees = db
    .prepare(
      `SELECT u.id, u.lastName, u.firstName, u.middleName,
              AVG(CAST(f.score AS REAL)) as avgScore,
              COUNT(f.id) as totalFeedbackCount,
              SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveFeedbackCount,
              SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeFeedbackCount
       FROM users u
       LEFT JOIN feedback f ON f.targetUserId = u.id AND f.createdAt >= ?
       WHERE u.role = 'employee'
         AND u.positionId = ?
       GROUP BY u.id
       ORDER BY avgScore DESC, positiveFeedbackCount DESC,
                (COALESCE(positiveFeedbackCount, 0) - COALESCE(negativeFeedbackCount, 0)) DESC,
                u.lastName ASC, u.firstName ASC`
    )
    .all(fromMs, position.id) as Array<{
    id: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number | null;
    negativeFeedbackCount: number | null;
  }>;

  const sorted = employees
    .map((row) => ({
      ...row,
      fullName: [row.lastName, row.firstName, row.middleName].filter(Boolean).join(" "),
      positiveFeedbackCount: row.positiveFeedbackCount ?? 0,
      negativeFeedbackCount: row.negativeFeedbackCount ?? 0,
    }))
    .sort((a, b) => {
      const av = a.avgScore ?? -1;
      const bv = b.avgScore ?? -1;
      const ap = a.positiveFeedbackCount;
      const bp = b.positiveFeedbackCount;
      const ad = a.positiveFeedbackCount - a.negativeFeedbackCount;
      const bd = b.positiveFeedbackCount - b.negativeFeedbackCount;
      const res = bv - av || bp - ap || bd - ad;
      return sort === "asc" ? -res : res;
    });

  return NextResponse.json({
    position,
    period: { days, fromMs },
    sort,
    employees: sorted,
  });
}
