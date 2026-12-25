import { z } from "zod";
import { MAX_RATE_CENTAVOS } from "@/lib/rates/schema";
import { parsePesoToCentavos } from "@/lib/money";
import { getSession, type SessionUser } from "@/lib/auth/session";

export type FormState = {
  formError?: string;
  fieldErrors?: Record<string, string>;
  savedAt?: number;
};

export type FormAction = (previous: FormState, formData: FormData) => Promise<FormState>;

export const peso = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      if (value.trim() === "") return undefined;
      try {
        return parsePesoToCentavos(value);
      } catch {
        return "invalid";
      }
    }
    return value;
  },
  z
    .number({ error: "Enter a peso amount, for example 1250.00" })
    .int()
    .min(0, "Amount cannot be negative")
    .max(MAX_RATE_CENTAVOS, "Amount is too large"),
);

export const optionalPeso = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      if (value.trim() === "") return undefined;
      try {
        return parsePesoToCentavos(value);
      } catch {
        return "invalid";
      }
    }
    return value;
  },
  z
    .number({ error: "Enter a peso amount, for example 1250.00" })
    .int()
    .min(0, "Amount cannot be negative")
    .max(MAX_RATE_CENTAVOS, "Amount is too large")
    .optional(),
);

export function formStateFromZod(error: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "form";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { fieldErrors };
}

export function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function optionalText(formData: FormData, key: string): string | null {
  const value = text(formData, key);
  return value ? value : null;
}

export function checkbox(formData: FormData, key: string): boolean {
  return formData.get(key) === "on";
}

export function dbError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : "";
  if (code === "P2002") return "That value is already in use. Try a different one.";
  if (message.includes("RoomHold_no_overlap") || message.includes("exclusion constraint")) {
    return "That room is already booked for those dates.";
  }
  if (code === "P2003" || code === "P2014") {
    return "That record is still in use and cannot be removed.";
  }
  return "Something went wrong. Try again.";
}

export function bookingCode(prefix: string): string {
  const time = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${time}${random}`;
}

export async function actionUser(): Promise<{ user: SessionUser } | { state: FormState }> {
  const user = await getSession();
  if (!user) return { state: { formError: "Your session expired. Sign in again." } };
  return { user };
}

export function adminOnly(user: SessionUser): FormState | null {
  return user.role === "ADMIN" ? null : { formError: "Only an administrator can do that." };
}

export function deskOnly(user: SessionUser): FormState | null {
  if (user.role === "FRONT_DESK") return null;
  if (user.role === "HOUSEKEEPING") {
    return { formError: "Housekeeping accounts can only manage housekeeping tasks." };
  }
  return { formError: "Administrator accounts use the admin area." };
}

