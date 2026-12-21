import type { Metadata } from "next";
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
  cancelTaskAction,
  completeTaskAction,
  createMaintenanceTaskAction,
  startTaskAction,
} from "@/lib/actions/rooms";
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

export default async function HousekeepingPage() {
  const { rooms, tasks, doneTasks } = await getHousekeepingData();
  const cleanable = rooms.filter((room) => room.status !== "OCCUPIED");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Housekeeping & maintenance"
        description="Rooms waiting to be turned over, repairs in progress, and the tasks that keep rooms sellable."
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
                      {task.assignedTo ? ` · ${task.assignedTo.name}` : ""}
                      {task.startedAt ? ` · started ${formatPhtDateTime(task.startedAt)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {task.status === "OPEN" ? (
                      <InlineForm action={startTaskAction} submitLabel="Start" buttonClassName={btnGhostClass}>
                        <input type="hidden" name="taskId" value={task.id} />
                      </InlineForm>
                    ) : null}
                    <InlineForm action={completeTaskAction} submitLabel="Mark done" buttonClassName={btnBrassClass}>
                      <input type="hidden" name="taskId" value={task.id} />
                    </InlineForm>
                  </div>
                </div>
                <InlineForm
                  action={cancelTaskAction}
                  submitLabel="Cancel task"
                  buttonClassName={btnDangerClass}
                  confirm="Cancel this task?"
                  className="mt-3 flex flex-wrap items-end gap-2 border-t border-navy-900/10 pt-3"
                >
                  <input type="hidden" name="taskId" value={task.id} />
                  <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                    <label htmlFor={`cancel-${task.id}`} className={labelClass}>
                      Cancel reason (optional)
                    </label>
                    <input id={`cancel-${task.id}`} name="reason" className={inputClass} />
                  </div>
                </InlineForm>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
        <h2 className="font-display text-xl font-bold text-ink-900">Report a maintenance problem</h2>
        <p className="mt-1 text-sm text-ink-600">
          Locks the room out of check-in until the task is marked done or cancelled.
        </p>
        {cleanable.length === 0 ? (
          <p className="mt-3 text-sm text-ink-600">All rooms are occupied. Free a room first.</p>
        ) : (
          <InlineForm
            action={createMaintenanceTaskAction}
            submitLabel="Lock room for maintenance"
            buttonClassName={btnPrimaryClass}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="maintRoom" className={labelClass}>
                Room
              </label>
              <select id="maintRoom" name="roomId" required className={`${inputClass} w-40`}>
                {cleanable.map((room) => (
                  <option key={room.id} value={room.id}>
                    Room {room.number} · {ROOM_STATUS_LABELS[room.status]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="maintPriority" className={labelClass}>
                Priority
              </label>
              <select id="maintPriority" name="priority" defaultValue="NORMAL" required className={`${inputClass} w-36`}>
                {TASK_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-w-[220px] flex-1 flex-col gap-1">
              <label htmlFor="maintDescription" className={labelClass}>
                What needs fixing?
              </label>
              <input
                id="maintDescription"
                name="description"
                required
                minLength={3}
                placeholder="e.g. Aircon leaking"
                className={inputClass}
              />
            </div>
          </InlineForm>
        )}
      </section>

      {doneTasks.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-ink-900">Recently closed</h2>
          <ul className="divide-y divide-navy-900/10 rounded-2xl border border-navy-900/10 bg-cream-50 px-4">
            {doneTasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-900">
                    Room {task.room.number} · {task.description}
                  </p>
                  <p className="text-xs text-ink-600">
                    {TASK_TYPE_LABELS[task.type]} · {TASK_STATUS_LABELS[task.status]}
                    {task.assignedTo ? ` · ${task.assignedTo.name}` : ""}
                    {task.completedAt ? ` · ${formatPhtDateTime(task.completedAt)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
