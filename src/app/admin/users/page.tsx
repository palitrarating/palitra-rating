import { requireRole } from "@/lib/auth";
import UsersClient from "./UsersClient";

export default async function AdminUsersPage() {
  await requireRole(["admin"]);
  return <UsersClient />;
}
