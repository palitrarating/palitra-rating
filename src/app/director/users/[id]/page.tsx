import { requireRole } from "@/lib/auth";
import UserClient from "./UserClient";

export default async function DirectorUserPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["director"]);
  const { id } = await params;
  return <UserClient userId={id} />;
}
