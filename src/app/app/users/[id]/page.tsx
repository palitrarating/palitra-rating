import { requireUser } from "@/lib/auth";
import UserClient from "./UserClient";

export default async function AppUserPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  return <UserClient userId={id} mode="employee" />;
}
