import { redirect } from "next/navigation";
import { getSession, type SessionRole, type SessionUser } from "./session";

export function homePath(role: SessionRole): string {
  if (role === "ADMIN") return "/admin";
  if (role === "HOUSEKEEPING") return "/housekeeping";
  return "/dashboard";
}

export async function requirePageUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "ADMIN") redirect("/admin");
  return session;
}

export async function requireDeskUser(): Promise<SessionUser> {
  const session = await requirePageUser();
  if (session.role === "HOUSEKEEPING") redirect("/housekeeping");
  return session;
}

export async function requireAdminUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "ADMIN") redirect(homePath(session.role));
  return session;
}
