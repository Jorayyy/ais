import { redirect } from "next/navigation";
import { getSession, type SessionUser } from "./session";

export async function requirePageUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireDeskUser(): Promise<SessionUser> {
  const session = await requirePageUser();
  if (session.role === "HOUSEKEEPING") redirect("/housekeeping");
  return session;
}

export async function requireAdminUser(): Promise<SessionUser> {
  const session = await requirePageUser();
  if (session.role !== "ADMIN") redirect(session.role === "HOUSEKEEPING" ? "/housekeeping" : "/dashboard");
  return session;
}
