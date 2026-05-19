import { NextResponse } from "next/server";

import type { AppRole, User } from "@/lib/auth";

export function isPrivilegedRole(role: AppRole) {
  return role === "admin" || role === "director";
}

export function canReceiveFeedback(role: AppRole) {
  return role === "employee" || role === "director";
}

export function canAppearInRankings(role: AppRole) {
  return role === "employee";
}

export function canModerateFeedback(role: AppRole) {
  return role === "admin" || role === "director";
}

export function forbiddenJson() {
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}

export function unauthorizedJson() {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export function assertRole(user: User, roles: AppRole[]) {
  return roles.includes(user.role);
}
