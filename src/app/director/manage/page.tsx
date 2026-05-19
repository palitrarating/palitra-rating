import { requireRole } from "@/lib/auth";
import ManageClient from "./ManageClient";

export default async function DirectorManagePage() {
  await requireRole(["director"]);
  return <ManageClient />;
}
