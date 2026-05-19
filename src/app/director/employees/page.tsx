import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function DirectorEmployeesPage() {
  await requireRole(["director"]);
  redirect("/director");
}
