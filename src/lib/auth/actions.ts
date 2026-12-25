"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { loginSchema, type LoginState } from "./login-schema";
import { verifyPassword } from "./password";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions, type SessionRole } from "./session";

const TIMING_EQUALIZER_HASH = "$2b$12$EWZtdi060IL8LCHjdHLMuezdzldHRL2qnB5kZOdnKHGLiY8/PfvWK";

type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
};

async function authenticate(formData: FormData): Promise<{ user: AuthenticatedUser } | { state: LoginState }> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: NonNullable<LoginState["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "email" && !fieldErrors.email) fieldErrors.email = issue.message;
      if (field === "password" && !fieldErrors.password) fieldErrors.password = issue.message;
    }
    return { state: { fieldErrors } };
  }

  let user;
  try {
    user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  } catch {
    return { state: { formError: "Sign-in is temporarily unavailable. Try again in a moment." } };
  }

  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? TIMING_EQUALIZER_HASH,
  );

  if (!user || !user.active || !passwordMatches) {
    return { state: { formError: "Email or password doesn’t match. Check both and try again." } };
  }

  return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

async function startSession(user: AuthenticatedUser): Promise<void> {
  const token = await createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions);
}

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const result = await authenticate(formData);
  if ("state" in result) return result.state;

  if (result.user.role === "ADMIN") {
    return { formError: "Administrator accounts sign in at the admin portal." };
  }

  await startSession(result.user);
  redirect(result.user.role === "HOUSEKEEPING" ? "/housekeeping" : "/dashboard");
}

export async function adminLoginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const result = await authenticate(formData);
  if ("state" in result) return result.state;

  if (result.user.role !== "ADMIN") {
    return { formError: "This sign-in is for administrator accounts only. Use the staff sign-in instead." };
  }

  await startSession(result.user);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function adminLogoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/admin/login");
}
