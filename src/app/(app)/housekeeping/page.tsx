import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InlineForm } from "@/components/inline-form";
import {
  EmptyState,
  PageHeader,
  StatusPill,
  btnBrassClass,
  btnDangerClass,
  btnGhostClass,
  btnPrimaryClass,
  inputClass,
  labelClass,
} from "@/components/ui";
import {
  assignTaskAction,
  cancelTaskAction,
  completeTaskAction,
  createTaskAction,
  editTaskAction,
  pauseTaskAction,
  reopenTaskAction,
  startTaskAction,
} from "@/lib/actions/rooms";
import { getSession } from "@/lib/auth/session";
import { getHousekeepingData } from "@/lib/frontdesk";
import {
  ROOM_STATUS_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/labels";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Housekeeping" };

const PRIORITY_STYLES: Record<string, string> = {
  LOW: "border-navy-900/20 bg-cream-50 text-ink-600",
  NORMAL: "border-navy-900/30 bg-cream-100 text-ink-900",
  HIGH: "border-brass-700/40 bg-brass-200 text-brass-700",
  URGENT: "border-danger-700/40 bg-danger-700/10 text-danger-700",
};

function AssigneeOptions({
  staff,
  currentId,
  currentName,
}: {
  staff: { id: string; name: string }[];
  currentId?: string | null;
  currentName?: string | null;
}) {
  const currentIsActive = currentId ? staff.some((member) => member.id === currentId) : true;
  return (
    <>
      <option value="">Unassigned</option>
      {staff.map((member) => (
        <option key={member.id} value={member.id}>
          {member.name}
        </option>
      ))}
      {currentId && !currentIsActive ? (
        <option value={currentId}>{currentName ?? "Current assignee"} (inactive)</option>
      ) : null}
    </>
  );
}

export default async function HousekeepingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const isAdmin = session.role === "ADMIN";
  const canManage = session.role !== "HOUSEKEEPING";
  const { rooms, tasks, doneTasks, staff } = await getHousekeepingData();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Housekeeping & maintenance"
        description="Rooms waiting to be turned over, repairs in progress, and who is responsible for each task."
      />

      <section aria-label="Room readiness" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rooms.map((room) => (
          <article key={room.id} className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-xl font-bold text-ink-900">Room {room.number}</p>
                <p className="text-xs text-ink-600">
                  Floor {room.floor} · {room.roomType.name}
                </p>
              </div>
              <StatusPill status={room.status} label={ROOM_STATUS_LABELS[room.status]} />
            </div>
            {room.notes ? <p className="mt-2 text-xs text-ink-600">Note: {room.notes}</p> : null}
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
        <h2 className="font-display text-xl font-bold text-ink-900">Create a task</h2>
        <p className="mt-1 text-sm text-ink-600">
          Housekeeping sets a free room to Cleaning; maintenance locks it out of check-in. Occupied rooms keep their
          status, so the task works as a note.
        </p>
        {rooms.length === 0 ? (
          <p className="mt-3 text-sm text-ink-600">No active rooms yet. Add rooms in Settings.</p>
        ) : (
          <InlineForm
            action={createTaskAction}
            submitLabel="Create task"
            buttonClassName={btnPrimaryClass}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="taskRoom" className={labelClass}>
                Room
              </label>
              <select id="taskRoom" name="roomId" required className={`${inputClass} w-56`}>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    Room {room.number} · {ROOM_STATUS_LABELS[room.status]} · Floor {room.floor}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="taskType" className={labelClass}>
                Type
              </label>
              <select id="taskType" name="type" defaultValue="HOUSEKEEPING" required className={`${inputClass} w-48`}>
                <option value="HOUSEKEEPING">Housekeeping</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="taskPriority" className={labelClass}>
                Priority
              </label>
              <select id="taskPriority" name="priority" defaultValue="NORMAL" required className={`${inputClass} w-32`}>
                {TASK_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            {isAdmin ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="taskAssignee" className={labelClass}>
                  Assign to
                </label>
                <select id="taskAssignee" name="assignedToId" defaultValue="" className={`${inputClass} w-44`}>
                  <AssigneeOptions staff={staff} />
                </select>
              </div>
            ) : null}
            <div className="flex min-w-[220px] flex-1 flex-col gap-1">
              <label htmlFor="taskDescription" className={labelClass}>
                Note or problem
              </label>
              <input
                id="taskDescription"
                name="description"
                placeholder="Optional note; required for maintenance"
                className={inputClass}
              />
            </div>
          </InlineForm>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-ink-900">Open tasks</h2>
        {tasks.length === 0 ? (
          <EmptyState>No open housekeeping or maintenance tasks. Rooms are ready.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {tasks.map((task) => (
              <li key={task.id} className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.NORMAL}`}
                      >
                        {TASK_PRIORITY_LABELS[task.priority]}
                      </span>
                      <span className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">
                        {TASK_TYPE_LABELS[task.type]} · Room {task.room.number} · {TASK_STATUS_LABELS[task.status]}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-ink-900">{task.description}</p>
                    <p className="mt-1 text-xs text-ink-600">
                      Raised by {task.createdBy.name} · {formatPhtDateTime(task.createdAt)}
                      {task.startedAt ? ` · started ${formatPhtDateTime(task.startedAt)}` : ""}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-ink-900">
                      {task.assignedTo ? `Assigned to ${task.assignedTo.name}` : "Unassigned"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-navy-900/10 pt-3">
                  {task.status === "OPEN" ? (
                    <InlineForm action={startTaskAction} submitLabel="Start" buttonClassName={btnGhostClass}>
                      <input type="hidden" name="taskId" value={task.id} />
                    </InlineForm>
                  ) : (
                    <InlineForm action={pauseTaskAction} submitLabel="Pause" buttonClassName={btnGhostClass}>
                      <input type="hidden" name="taskId" value={task.id} />
                    </InlineForm>
                  )}
                  <InlineForm action={completeTaskAction} submitLabel="Mark done" buttonClassName={btnBrassClass}>
                    <input type="hidden" name="taskId" value={task.id} />
                  </InlineForm>
                </div>

                {isAdmin ? (
                  <InlineForm
                    action={assignTaskAction}
                    submitLabel="Assign"
                    buttonClassName={btnPrimaryClass}
                    className="mt-3 flex flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="taskId" value={task.id} />
                    <div className="flex flex-col gap-1">
                      <label htmlFor={`assign-${task.id}`} className={labelClass}>
                        Assigned to
                      </label>
                      <select
                        id={`assign-${task.id}`}
                        name="assignedToId"
                        defaultValue={task.assignedToId ?? ""}
                        className={`${inputClass} w-48`}
                      >
                        <AssigneeOptions
                          staff={staff}
                          currentId={task.assignedToId}
                          currentName={task.assignedTo?.name}
                        />
                      </select>
                    </div>
                  </InlineForm>
                ) : null}

                {canManage ? (
                <details className="mt-3 border-t border-navy-900/10 pt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-ink-900">Edit task</summary>
                  <InlineForm
                    action={editTaskAction}
                    submitLabel="Save changes"
                    buttonClassName={btnPrimaryClass}
                    className="mt-3 flex flex-wrap items-end gap-3"
                  >
                    <input type="hidden" name="taskId" value={task.id} />
                    <div className="flex flex-col gap-1">
                      <label htmlFor={`edit-priority-${task.id}`} className={labelClass}>
                        Priority
                      </label>
                      <select
                        id={`edit-priority-${task.id}`}
                        name="priority"
                        defaultValue={task.priority}
                        required
                        className={`${inputClass} w-32`}
                      >
                        {TASK_PRIORITY_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {isAdmin ? (
                      <div className="flex flex-col gap-1">
                        <label htmlFor={`edit-assignee-${task.id}`} className={labelClass}>
                          Assign to
                        </label>
                        <select
                          id={`edit-assignee-${task.id}`}
                          name="assignedToId"
                          defaultValue={task.assignedToId ?? ""}
                          className={`${inputClass} w-44`}
                        >
                          <AssigneeOptions
                            staff={staff}
                            currentId={task.assignedToId}
                            currentName={task.assignedTo?.name}
                          />
                        </select>
                      </div>
                    ) : null}
                    <div className="flex min-w-[220px] flex-1 flex-col gap-1">
                      <label htmlFor={`edit-description-${task.id}`} className={labelClass}>
                        Note
                      </label>
                      <input
                        id={`edit-description-${task.id}`}
                        name="description"
                        required
                        minLength={3}
                        defaultValue={task.description}
                        className={inputClass}
                      />
                    </div>
                  </InlineForm>
                </details>
                ) : null}

                {canManage ? (
                <details className="mt-2 border-t border-navy-900/10 pt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-danger-700">Cancel task</summary>
                  <InlineForm
                    action={cancelTaskAction}
                    submitLabel="Cancel task"
                    buttonClassName={btnDangerClass}
                    confirm="Cancel this task?"
                    className="mt-3 flex flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="taskId" value={task.id} />
                    <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                      <label htmlFor={`cancel-${task.id}`} className={labelClass}>
                        Cancel reason (optional)
                      </label>
                      <input id={`cancel-${task.id}`} name="reason" className={inputClass} />
                    </div>
                  </InlineForm>
                </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {doneTasks.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-ink-900">Recently closed</h2>
          <ul className="divide-y divide-navy-900/10 rounded-2xl border border-navy-900/10 bg-cream-50 px-4">
            {doneTasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-ink-900">
                    Room {task.room.number} · {task.description}
                  </p>
                  <p className="text-xs text-ink-600">
                    {TASK_TYPE_LABELS[task.type]} · {TASK_STATUS_LABELS[task.status]}
                    {task.assignedTo ? ` · ${task.assignedTo.name}` : ""}
                    {task.completedAt ? ` · ${formatPhtDateTime(task.completedAt)}` : ""}
                  </p>
                </div>
                {canManage ? (
                  <InlineForm
                    action={reopenTaskAction}
                    submitLabel="Reopen"
                    buttonClassName={btnGhostClass}
                    confirm={`Reopen this ${TASK_TYPE_LABELS[task.type].toLowerCase()} task for room ${task.room.number}?`}
                  >
                    <input type="hidden" name="taskId" value={task.id} />
                  </InlineForm>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
