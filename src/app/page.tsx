import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/page-guard";

export default async function HomePage() {
  const session = await getSession();
  redirect(session ? homePath(session.role) : "/login");
}
