import { requireRole } from "@/lib/auth";
import PositionsClient from "./PositionsClient";

export default async function AdminPositionsPage() {
  await requireRole(["admin"]);
  return <PositionsClient />;
}
