import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export default async function HomePage() {
  const session = await getSession();
  redirect(session ? (session.role === "HOUSEKEEPING" ? "/housekeeping" : "/dashboard") : "/login");
}
