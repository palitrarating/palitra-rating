import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

export async function GET() {
  const auth = await requireApiRole(["employee"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  if (!auth.positionId) {
    return NextResponse.json({ posts: [] });
  }

  const rows = db
    .prepare(
      `SELECT
        p.id,
        p.text,
        p.createdAt,
        p.updatedAt,
        c.id as categoryId,
        c.name as categoryName,
        u.id as authorUserId,
        (u.lastName || ' ' || u.firstName || COALESCE(' ' || u.middleName, '')) as authorFullName,
        CASE WHEN v.firstSeenAt IS NULL THEN 1 ELSE 0 END as isNew
      FROM board_post_targets t
      JOIN board_posts p ON p.id = t.postId
      JOIN board_categories c ON c.id = p.categoryId
      JOIN users u ON u.id = p.authorUserId
      LEFT JOIN board_post_views v ON v.postId = p.id AND v.userId = ?
      WHERE t.positionId = ?
      ORDER BY p.createdAt DESC
      LIMIT 50`
    )
    .all(auth.id, auth.positionId) as Array<{
    id: string;
    text: string;
    createdAt: number;
    updatedAt: number;
    categoryId: string;
    categoryName: string;
    authorUserId: string;
    authorFullName: string;
    isNew: 0 | 1;
  }>;

  return NextResponse.json({
    posts: rows.map((r) => ({
      ...r,
      authorFullName: r.authorFullName.trim(),
      isNew: Boolean(r.isNew),
    })),
  });
}
