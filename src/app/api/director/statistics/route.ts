import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const QuerySchema = z.object({
  dimension: z.enum(["employees", "positions", "markers"]).optional(),
  metric: z.enum(["positive", "negative", "avg"]).optional(),
  bucket: z.enum(["day", "week", "month"]).optional(),
  seriesIds: z.string().optional(),
});

type Row = {
  seriesId: string;
  seriesName: string;
  bucketStart: number;
  positiveCount: number;
  negativeCount: number;
  avgScore: number | null;
};

function bucketMs(bucket: "day" | "week" | "month") {
  if (bucket === "day") return 24 * 60 * 60 * 1000;
  if (bucket === "week") return 7 * 24 * 60 * 60 * 1000;
  return 30 * 24 * 60 * 60 * 1000;
}

function lookbackBuckets(bucket: "day" | "week" | "month") {
  if (bucket === "day") return 14;
  if (bucket === "week") return 12;
  return 12;
}

export async function GET(req: Request) {
  const auth = await requireApiRole(["director"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    dimension: url.searchParams.get("dimension") ?? undefined,
    metric: url.searchParams.get("metric") ?? undefined,
    bucket: url.searchParams.get("bucket") ?? undefined,
    seriesIds: url.searchParams.get("seriesIds") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const dimension = parsed.data.dimension ?? "positions";
  const metric = parsed.data.metric ?? "positive";
  const bucket = parsed.data.bucket ?? "week";

  const requestedSeriesIds = (parsed.data.seriesIds ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const stepMs = bucketMs(bucket);
  const buckets = lookbackBuckets(bucket);
  const now = Date.now();
  const toMs = now;
  const fromMs = now - buckets * stepMs;

  const rows =
    dimension === "employees"
      ? (db
          .prepare(
            `SELECT u.id as seriesId,
                    (u.lastName || ' ' || u.firstName || COALESCE(' ' || u.middleName, '')) as seriesName,
                    CAST(((f.createdAt - ?) / ?) AS INTEGER) as bucketIndex,
                    SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveCount,
                    SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeCount,
                    AVG(CAST(f.score AS REAL)) as avgScore
             FROM feedback f
             JOIN users u ON u.id = f.targetUserId
             WHERE u.role = 'employee'
               AND f.createdAt >= ? AND f.createdAt < ?
             GROUP BY u.id, bucketIndex`
          )
          .all(fromMs, stepMs, fromMs, toMs) as Array<{
          seriesId: string;
          seriesName: string;
          bucketIndex: number;
          positiveCount: number | null;
          negativeCount: number | null;
          avgScore: number | null;
        }>)
      : dimension === "positions"
        ? (db
            .prepare(
              `SELECT p.id as seriesId,
                      p.name as seriesName,
                      CAST(((f.createdAt - ?) / ?) AS INTEGER) as bucketIndex,
                      SUM(CASE WHEN f.score >= 4 THEN 1 ELSE 0 END) as positiveCount,
                      SUM(CASE WHEN f.score <= 3 THEN 1 ELSE 0 END) as negativeCount,
                      AVG(CAST(f.score AS REAL)) as avgScore
               FROM feedback f
               JOIN users u ON u.id = f.targetUserId AND u.role = 'employee'
               JOIN positions p ON p.id = u.positionId
               WHERE f.createdAt >= ? AND f.createdAt < ?
               GROUP BY p.id, bucketIndex`
            )
            .all(fromMs, stepMs, fromMs, toMs) as Array<{
            seriesId: string;
            seriesName: string;
            bucketIndex: number;
            positiveCount: number | null;
            negativeCount: number | null;
            avgScore: number | null;
          }>)
        : (db
            .prepare(
              `SELECT qr.id as seriesId,
                      qr.text as seriesName,
                      CAST(((f.createdAt - ?) / ?) AS INTEGER) as bucketIndex,
                      COUNT(1) as positiveCount,
                      0 as negativeCount,
                      NULL as avgScore
               FROM feedback f
               JOIN feedback_quick_replies fqr ON fqr.feedbackId = f.id
               JOIN quick_replies qr ON qr.id = fqr.quickReplyId
               WHERE f.createdAt >= ? AND f.createdAt < ?
               GROUP BY qr.id, bucketIndex`
            )
            .all(fromMs, stepMs, fromMs, toMs) as Array<{
            seriesId: string;
            seriesName: string;
            bucketIndex: number;
            positiveCount: number | null;
            negativeCount: number | null;
            avgScore: number | null;
          }>);

  const normalized: Row[] = rows
    .filter((r) => r.bucketIndex >= 0 && r.bucketIndex < buckets)
    .map((r) => ({
      seriesId: r.seriesId,
      seriesName: r.seriesName.trim(),
      bucketStart: fromMs + r.bucketIndex * stepMs,
      positiveCount: r.positiveCount ?? 0,
      negativeCount: r.negativeCount ?? 0,
      avgScore: r.avgScore,
    }));

  const scoreBySeriesId = new Map<string, number>();
  for (const r of normalized) {
    const prev = scoreBySeriesId.get(r.seriesId) ?? 0;
    const add = metric === "positive" ? r.positiveCount : metric === "negative" ? r.negativeCount : r.avgScore ?? 0;
    scoreBySeriesId.set(r.seriesId, prev + add);
  }

  const availableSeries = Array.from(scoreBySeriesId.entries())
    .map(([id, total]) => {
      const name = normalized.find((r) => r.seriesId === id)?.seriesName ?? id;
      return { id, name, total };
    })
    .sort((a, b) => b.total - a.total)
    .map(({ id, name }) => ({ id, name }));

  const topSeriesIds = Array.from(scoreBySeriesId.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id]) => id);

  const selectedSeriesIds = requestedSeriesIds.length > 0 ? requestedSeriesIds : topSeriesIds;

  const labels = Array.from({ length: buckets }, (_, i) => {
    const start = fromMs + i * stepMs;
    return { start, label: new Date(start).toLocaleDateString() };
  });

  const seriesMap = new Map<
    string,
    {
      id: string;
      name: string;
      points: Array<{ x: number; positive: number; negative: number; avg: number }>;
    }
  >();

  for (const id of selectedSeriesIds) {
    seriesMap.set(id, { id, name: id, points: [] });
  }

  for (const r of normalized) {
    if (!seriesMap.has(r.seriesId)) continue;
    const s = seriesMap.get(r.seriesId)!;
    s.name = r.seriesName;
    const x = Math.floor((r.bucketStart - fromMs) / stepMs);
    s.points.push({
      x,
      positive: r.positiveCount,
      negative: r.negativeCount,
      avg: r.avgScore ?? 0,
    });
  }

  const series = Array.from(seriesMap.values()).map((s) => {
    const positiveValues = Array.from({ length: buckets }, (_, i) => {
      const p = s.points.find((pp) => pp.x === i);
      return p ? p.positive : 0;
    });
    const negativeValues = Array.from({ length: buckets }, (_, i) => {
      const p = s.points.find((pp) => pp.x === i);
      return p ? p.negative : 0;
    });
    const avgValues = Array.from({ length: buckets }, (_, i) => {
      const p = s.points.find((pp) => pp.x === i);
      return p ? p.avg : 0;
    });

    const values =
      metric === "positive" ? positiveValues : metric === "negative" ? negativeValues : avgValues;

    return {
      id: s.id,
      name: s.name,
      values,
      positiveValues,
      negativeValues,
      avgValues,
    };
  });

  return NextResponse.json({
    dimension,
    metric,
    bucket,
    range: { fromMs, toMs },
    labels,
    availableSeries,
    series,
  });
}
