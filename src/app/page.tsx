import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth";

export default async function Home() {
  const jar = await cookies();
  const sessionId = jar.get("sessionId")?.value;
  if (sessionId) {
    const sessionUser = await getSessionUser(sessionId);
    const role = sessionUser?.user?.role;
    if (role === "director") redirect("/director");
    if (role === "admin") redirect("/admin");
    if (role === "employee") redirect("/app");
  }

  redirect("/login");
}
