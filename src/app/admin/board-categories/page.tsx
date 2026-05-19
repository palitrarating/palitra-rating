import { requireRole } from "@/lib/auth";
import BoardCategoriesClient from "./BoardCategoriesClient";

export default async function AdminBoardCategoriesPage() {
  await requireRole(["admin"]);
  return <BoardCategoriesClient />;
}
