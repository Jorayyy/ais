import type { Metadata } from "next";
import { PasswordForm } from "@/components/password-form";
import { PageHeader, cardClass } from "@/components/ui";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { ROLE_LABELS } from "@/lib/labels";

export const metadata: Metadata = { title: "Account" };

export default async function AdminAccountPage() {
  const session = await requireAdminUser();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Account" description="Your administrator sign-in details and password." />

      <section className={cardClass}>
        <h2 className="font-display text-xl font-bold text-ink-900">Signed in as</h2>
        <p className="mt-2 font-semibold text-ink-900">{session.name}</p>
        <p className="text-sm text-ink-600">
          {session.email} · {ROLE_LABELS[session.role]}
        </p>
      </section>

      <section className={cardClass}>
        <h2 className="font-display text-xl font-bold text-ink-900">Change password</h2>
        <p className="mt-1 mb-3 text-sm text-ink-600">
          Enter your current password, then choose a new one of at least 8 characters.
        </p>
        <PasswordForm />
      </section>
    </div>
  );
}
