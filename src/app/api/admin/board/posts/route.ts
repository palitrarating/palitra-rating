import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

export async function GET(req: Request) {
  const auth = await requireApiRole(["admin"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const sort = (url.searchParams.get("sort") ?? "desc").toLowerCase() === "asc" ? "asc" : "desc";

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
        COALESCE(GROUP_CONCAT(pos.name, ', '), '') as targets
      FROM board_posts p
      JOIN board_categories c ON c.id = p.categoryId
      JOIN users u ON u.id = p.authorUserId
      LEFT JOIN board_post_targets t ON t.postId = p.id
      LEFT JOIN positions pos ON pos.id = t.positionId
      WHERE (? = '' OR p.text LIKE '%' || ? || '%')
      GROUP BY p.id
      ORDER BY p.createdAt ${sort.toUpperCase()}`
    )
    .all(q, q) as Array<{
    id: string;
    text: string;
    createdAt: number;
    updatedAt: number;
    categoryId: string;
    categoryName: string;
    authorUserId: string;
    authorFullName: string;
    targets: string;
  }>;

  return NextResponse.json({ posts: rows.map((r) => ({ ...r, authorFullName: r.authorFullName.trim() })) });
}
