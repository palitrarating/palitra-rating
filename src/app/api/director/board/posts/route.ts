import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const CreateSchema = z.object({
  categoryId: z.string().trim().min(1),
  text: z.string().trim().min(1).max(5000),
  targetPositionIds: z.array(z.string().trim().min(1)).min(1),
});

export async function GET(req: Request) {
  const auth = await requireApiRole(["director"]);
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
        COALESCE(GROUP_CONCAT(pos.name, ', '), '') as targets
      FROM board_posts p
      JOIN board_categories c ON c.id = p.categoryId
      LEFT JOIN board_post_targets t ON t.postId = p.id
      LEFT JOIN positions pos ON pos.id = t.positionId
      WHERE p.authorUserId = ?
        AND (? = '' OR p.text LIKE '%' || ? || '%')
      GROUP BY p.id
      ORDER BY p.createdAt ${sort.toUpperCase()}`
    )
    .all(auth.id, q, q) as Array<{
    id: string;
    text: string;
    createdAt: number;
    updatedAt: number;
    categoryId: string;
    categoryName: string;
    targets: string;
  }>;

  return NextResponse.json({ posts: rows });
}

export async function POST(req: Request) {
  const auth = await requireApiRole(["director"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = CreateSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const existsCategory = db
    .prepare(`SELECT id FROM board_categories WHERE id = ? LIMIT 1`)
    .get(parsed.data.categoryId) as { id: string } | undefined;
  if (!existsCategory) return NextResponse.json({ error: "category_not_found" }, { status: 404 });

  const now = Date.now();
  const id = crypto.randomUUID();

  const insertPost = db.prepare(
    `INSERT INTO board_posts (id, authorUserId, categoryId, text, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertTarget = db.prepare(
    `INSERT INTO board_post_targets (postId, positionId, createdAt) VALUES (?, ?, ?)`
  );

  const tx = db.transaction(() => {
    insertPost.run(id, auth.id, parsed.data.categoryId, parsed.data.text, now, now);
    for (const posId of parsed.data.targetPositionIds) {
      insertTarget.run(id, posId, now);
    }
  });

  try {
    tx();
  } catch {
    return NextResponse.json({ error: "create_failed" }, { status: 500 });
  }

  writeAuditLog({
    actorUserId: auth.id,
    actionType: "board_post_create",
    entityType: "board_post",
    entityId: id,
    details: {
      categoryId: parsed.data.categoryId,
      targetPositionIds: parsed.data.targetPositionIds,
    },
  });

  return NextResponse.json({ ok: true, id });
}
