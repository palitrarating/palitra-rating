import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { unauthorizedJson, forbiddenJson } from "@/lib/permissions";

const QuerySchema = z.object({
  q: z.string().optional(),
  userId: z.string().uuid().optional(),
  score: z.coerce.number().int().min(1).max(5).optional(),
});

export async function GET(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    q: url.searchParams.get("q") ?? undefined,
    userId: url.searchParams.get("userId") ?? undefined,
    score: url.searchParams.get("score") ?? undefined,
  });
  if (!parsed.success) return NextResponse.json({ error: "invalid_query" }, { status: 400 });

  const q = parsed.data.q?.trim() ?? "";
  const like = `%${q}%`;
  const userId = parsed.data.userId ?? "";
  const score = parsed.data.score ?? 0;

  const rows = db
    .prepare(
      `SELECT f.id, f.requestNumber, f.authorUserId, f.targetUserId, f.score, f.comment, f.createdAt, f.updatedAt,
              au.lastName as authorLastName, au.firstName as authorFirstName, au.middleName as authorMiddleName,
              tu.lastName as targetLastName, tu.firstName as targetFirstName, tu.middleName as targetMiddleName
       FROM feedback f
       JOIN users au ON au.id = f.authorUserId
       JOIN users tu ON tu.id = f.targetUserId
       WHERE (? = '' OR f.requestNumber LIKE ? OR COALESCE(f.comment, '') LIKE ?)
         AND (? = '' OR f.authorUserId = ? OR f.targetUserId = ?)
         AND (? = 0 OR f.score = ?)
       ORDER BY f.createdAt DESC`
    )
    .all(q, like, like, userId, userId, userId, score, score) as Array<{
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

  return NextResponse.json({
    feedback: rows.map((row) => ({
      ...row,
      authorFullName: [row.authorLastName, row.authorFirstName, row.authorMiddleName].filter(Boolean).join(" "),
      targetFullName: [row.targetLastName, row.targetFirstName, row.targetMiddleName].filter(Boolean).join(" "),
    })),
  });
}
