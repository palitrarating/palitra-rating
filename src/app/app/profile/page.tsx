import { fullName, requireUser } from "@/lib/auth";
import ProfileClient from "./ProfileClient";

export default async function ProfilePage() {
  const user = await requireUser();
  return <ProfileClient initialName={fullName(user)} />;
}
