"use client";

import { useState } from "react";
import type { getStaffSettings } from "@/lib/admin";
import { saveStaffAction } from "@/lib/actions/settings";
import { ROLE_LABELS } from "@/lib/labels";
import { Field, btnInfoClass, inputClass, selectClass } from "@/components/ui";
import { ActiveCheck, ActivePill, EditorForm, EmptyNote, Row, Toast, panelClass, useToast } from "./editor";

type StaffData = Awaited<ReturnType<typeof getStaffSettings>>;

function StaffFields({
  prefix,
  member,
  isSelf,
}: {
  prefix: string;
  member?: StaffData[number];
  isSelf: boolean;
}) {
  return (
    <>
      {member ? <input type="hidden" name="id" value={member.id} /> : null}
      <Field label="Name" htmlFor={`${prefix}-name`} className="w-full sm:w-40">
        <input id={`${prefix}-name`} name="name" required defaultValue={member?.name} className={inputClass} />
      </Field>
      <Field label="Email" htmlFor={`${prefix}-email`} className="w-full sm:w-52">
        <input
          id={`${prefix}-email`}
          name="email"
          type="email"
          required
          autoComplete="off"
          defaultValue={member?.email}
          className={inputClass}
        />
      </Field>
      <Field label={member ? "New password" : "Temporary password"} htmlFor={`${prefix}-password`} className="w-48">
        <input
          id={`${prefix}-password`}
          name="password"
          type="password"
          required={!member}
          minLength={8}
          autoComplete="new-password"
          placeholder={member ? "Leave blank to keep" : "At least 8 characters"}
          className={inputClass}
        />
      </Field>
      <Field label="Role" htmlFor={`${prefix}-role`} className="w-36">
        <select
          id={`${prefix}-role`}
          name="role"
          defaultValue={member?.role ?? "FRONT_DESK"}
          required
          className={selectClass}
        >
          <option value="FRONT_DESK">{ROLE_LABELS.FRONT_DESK}</option>
          <option value="HOUSEKEEPING">{ROLE_LABELS.HOUSEKEEPING}</option>
          <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
        </select>
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={member?.active ?? true} />
      {isSelf ? (
        <p className="w-full text-xs text-ink-600">This is your account. You cannot deactivate or demote yourself.</p>
      ) : null}
    </>
  );
}

export function StaffClient({ staff, currentUserId }: { staff: StaffData; currentUserId: string }) {
  const { toast, showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className={panelClass}>
        <p className="mb-3 text-sm font-semibold text-ink-900">Add a staff account</p>
        <EditorForm
          action={saveStaffAction}
          submitLabel="Add staff"
          submitClassName={btnInfoClass}
          resetOnSuccess
          onSaved={() => showToast("Staff account added")}
        >
          <StaffFields prefix="new-staff" isSelf={false} />
        </EditorForm>
      </div>

      {staff.length === 0 ? (
        <EmptyNote>No staff accounts yet.</EmptyNote>
      ) : (
        <ul className="flex flex-col gap-2">
          {staff.map((member) => {
            const isEditing = editingId === member.id;
            return (
              <Row
                key={member.id}
                editing={isEditing}
                onEdit={() => setEditingId(member.id)}
                summary={
                  <>
                    {member.name}
                    {member.id === currentUserId ? (
                      <span className="text-xs font-normal text-ink-600">(you)</span>
                    ) : null}
                    <span className="font-normal text-ink-600">· {ROLE_LABELS[member.role]}</span>
                    <ActivePill active={member.active} />
                  </>
                }
                meta={member.email}
                editor={
                  <EditorForm
                    action={saveStaffAction}
                    submitLabel="Save changes"
                    onSaved={() => {
                      setEditingId(null);
                      showToast(`${member.name} updated`);
                    }}
                    onCancel={() => setEditingId(null)}
                  >
                    <StaffFields prefix={`staff-${member.id}`} member={member} isSelf={member.id === currentUserId} />
                  </EditorForm>
                }
              />
            );
          })}
        </ul>
      )}

      <Toast toast={toast} />
    </div>
  );
}
