import { NextResponse } from "next/server";
import { z } from "zod";

import { requireApiRole } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { forbiddenJson, unauthorizedJson } from "@/lib/permissions";

const BodySchema = z.object({
  postIds: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(req: Request) {
  const auth = await requireApiRole(["employee"]);
  if (!auth) return unauthorizedJson();
  if (auth === "forbidden") return forbiddenJson();

  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const now = Date.now();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO board_post_views (userId, postId, firstSeenAt)
     VALUES (?, ?, ?)`
  );

  db.exec("BEGIN");
  try {
    for (const postId of parsed.data.postIds) {
      insert.run(auth.id, postId, now);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  return NextResponse.json({ ok: true });
}
