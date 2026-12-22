import type { Metadata } from "next";
import { PasswordForm } from "@/components/password-form";
import { PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/page-guard";
import { ROLE_LABELS } from "@/lib/labels";

export const metadata: Metadata = { title: "Account" };

const shellClass = "rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5";

export default async function AccountPage() {
  const session = await requirePageUser();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Account" description="Your sign-in details and password." />

      <section className={shellClass}>
        <h2 className="font-display text-xl font-bold text-ink-900">Signed in as</h2>
        <p className="mt-2 font-semibold text-ink-900">{session.name}</p>
        <p className="text-sm text-ink-600">
          {session.email} · {ROLE_LABELS[session.role]}
        </p>
      </section>

      <section className={shellClass}>
        <h2 className="font-display text-xl font-bold text-ink-900">Change password</h2>
        <p className="mb-3 mt-1 text-sm text-ink-600">
          Enter your current password, then choose a new one of at least 8 characters.
        </p>
        <PasswordForm />
      </section>
    </div>
  );
}
