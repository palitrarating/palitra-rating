import { requireRole } from "@/lib/auth";
import BoardPostsClient from "./BoardPostsClient";

export default async function AdminBoardPostsPage() {
  await requireRole(["admin"]);
  return <BoardPostsClient />;
}
