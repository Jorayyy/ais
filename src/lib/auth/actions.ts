"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { loginSchema, type LoginState } from "./login-schema";
import { verifyPassword } from "./password";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "./session";

const TIMING_EQUALIZER_HASH = "$2b$12$EWZtdi060IL8LCHjdHLMuezdzldHRL2qnB5kZOdnKHGLiY8/PfvWK";

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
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
    return { fieldErrors };
  }

  let user;
  try {
    user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  } catch {
    return { formError: "Sign-in is temporarily unavailable. Try again in a moment." };
  }

  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? TIMING_EQUALIZER_HASH,
  );

  if (!user || !user.active || !passwordMatches) {
    return { formError: "Email or password doesn’t match. Check both and try again." };
  }

  const token = await createSessionToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions);

  redirect(user.role === "HOUSEKEEPING" ? "/housekeeping" : "/dashboard");
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}
