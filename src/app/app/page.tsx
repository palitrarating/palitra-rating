import { fullName, requireUser } from "@/lib/auth";
import AppClient from "./AppClient";

export default async function AppHome() {
  const user = await requireUser();

  return <AppClient userName={fullName(user)} />;
}
