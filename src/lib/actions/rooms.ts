"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { phtDateKey, phtDayRange } from "@/lib/time";
import { actionUser, dbError, deskOnly, formStateFromZod, optionalText, text, type FormState } from "./common";

const prioritySchema = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);

const createTaskSchema = z.object({
  roomId: z.string().min(1, "Choose a room"),
  type: z.enum(["HOUSEKEEPING", "MAINTENANCE"]),
  priority: prioritySchema,
  description: z.string().trim().max(300).optional(),
  assignedToId: z.string().optional(),
});

export async function createTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const canAssign = access.user.role === "FRONT_DESK";
  const parsed = createTaskSchema.safeParse({
    roomId: text(formData, "roomId"),
    type: text(formData, "type"),
    priority: text(formData, "priority"),
    description: optionalText(formData, "description") ?? undefined,
    assignedToId: canAssign ? text(formData, "assignedToId") || undefined : undefined,
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const room = await prisma.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room || !room.active) return { formError: "That room is not available." };

  const note = parsed.data.description?.trim() ?? "";
  if (parsed.data.type === "MAINTENANCE" && note.length < 3) {
    return { fieldErrors: { description: "Describe what needs fixing (at least 3 characters)." } };
  }

  let assignedToId: string | null = null;
  if (parsed.data.assignedToId) {
    const assignee = await prisma.user.findUnique({
      where: { id: parsed.data.assignedToId },
      select: { id: true, active: true },
    });
    if (!assignee || !assignee.active) return { fieldErrors: { assignedToId: "Choose an active staff account." } };
    assignedToId = assignee.id;
  }

  let taskId = "";
  try {
    await prisma.$transaction(async (tx) => {
      const task = await tx.roomTask.create({
        data: {
          roomId: room.id,
          type: parsed.data.type,
          priority: parsed.data.priority,
          description: note || `Turn over room ${room.number}`,
          assignedToId,
          createdById: access.user.id,
        },
      });
      taskId = task.id;
      if (room.status !== "OCCUPIED") {
        await tx.room.update({
          where: { id: room.id },
          data: { status: parsed.data.type === "MAINTENANCE" ? "MAINTENANCE" : "CLEANING" },
        });
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "TASK_CREATE",
    entity: "RoomTask",
    entityId: taskId,
    summary: `Created ${parsed.data.type.toLowerCase()} task for Room ${room.number}: ${note || `Turn over room ${room.number}`}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function assignTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const taskId = text(formData, "taskId");
  const assignedToId = text(formData, "assignedToId") || null;
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status === "DONE" || task.status === "CANCELLED") {
    return { formError: "Closed tasks cannot be reassigned. Reopen it first." };
  }

  let assigneeName: string | null = null;
  if (assignedToId) {
    const assignee = await prisma.user.findUnique({
      where: { id: assignedToId },
      select: { id: true, active: true, name: true },
    });
    if (!assignee || !assignee.active) return { fieldErrors: { assignedToId: "Choose an active staff account." } };
    assigneeName = assignee.name;
  }

  await prisma.roomTask.update({ where: { id: task.id }, data: { assignedToId } });
  await logAudit({
    userId: access.user.id,
    action: "TASK_ASSIGN",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Assigned "${task.description}" to ${assigneeName ?? "Unassigned"}`,
  });
  revalidatePath("/", "layout");
  return {};
}

const editTaskSchema = z.object({
  taskId: z.string().min(1),
  priority: prioritySchema,
  description: z.string().trim().min(3, "Write a short note (at least 3 characters)").max(300),
  assignedToId: z.string().optional(),
});

export async function editTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const canAssign = access.user.role === "FRONT_DESK";
  const parsed = editTaskSchema.safeParse({
    taskId: text(formData, "taskId"),
    priority: text(formData, "priority"),
    description: text(formData, "description"),
    assignedToId: canAssign ? text(formData, "assignedToId") || undefined : undefined,
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const task = await prisma.roomTask.findUnique({ where: { id: parsed.data.taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status === "DONE" || task.status === "CANCELLED") {
    return { formError: "That task is closed. Reopen it before editing." };
  }

  let assignedToId: string | null | undefined;
  if (canAssign) {
    assignedToId = parsed.data.assignedToId ?? null;
    if (assignedToId) {
      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId },
        select: { id: true, active: true },
      });
      if (!assignee || !assignee.active) return { fieldErrors: { assignedToId: "Choose an active staff account." } };
    }
  }

  await prisma.roomTask.update({
    where: { id: task.id },
    data: {
      priority: parsed.data.priority,
      description: parsed.data.description,
      ...(canAssign ? { assignedToId } : {}),
    },
  });
  await logAudit({
    userId: access.user.id,
    action: "TASK_EDIT",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Edited task: ${parsed.data.description} (${parsed.data.priority})`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function startTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const taskId = text(formData, "taskId");
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status !== "OPEN") return { formError: "That task has already started." };

  await prisma.roomTask.update({
    where: { id: task.id },
    data: { status: "IN_PROGRESS", startedAt: new Date(), assignedToId: task.assignedToId ?? access.user.id },
  });
  await logAudit({
    userId: access.user.id,
    action: "TASK_START",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Started task: ${task.description}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function pauseTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const taskId = text(formData, "taskId");
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status !== "IN_PROGRESS") return { formError: "Only a task in progress can be paused." };

  await prisma.roomTask.update({ where: { id: task.id }, data: { status: "OPEN", startedAt: null } });
  await logAudit({
    userId: access.user.id,
    action: "TASK_PAUSE",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Paused task: ${task.description}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function completeTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const taskId = text(formData, "taskId");
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status === "DONE" || task.status === "CANCELLED") {
    return { formError: "That task is already closed." };
  }

  const now = new Date();
  const { start, end } = phtDayRange(phtDateKey(now));

  try {
    await prisma.$transaction(async (tx) => {
      await tx.roomTask.update({
        where: { id: task.id },
        data: { status: "DONE", completedAt: now, assignedToId: task.assignedToId ?? access.user.id },
      });

      const room = await tx.room.findUnique({ where: { id: task.roomId } });
      if (!room || room.status === "OCCUPIED") return;

      const arrivalToday = await tx.reservation.count({
        where: {
          roomId: task.roomId,
          status: "RESERVED",
          plannedCheckInAt: { gte: start, lt: end },
        },
      });
      await tx.room.update({
        where: { id: task.roomId },
        data: { status: arrivalToday > 0 ? "RESERVED" : "AVAILABLE" },
      });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "TASK_COMPLETE",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Completed task: ${task.description}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function cancelTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const taskId = text(formData, "taskId");
  const reason = optionalText(formData, "reason");
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status === "DONE" || task.status === "CANCELLED") {
    return { formError: "That task is already closed." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.roomTask.update({
        where: { id: task.id },
        data: {
          status: "CANCELLED",
          completedAt: new Date(),
          description: reason ? `${task.description} · Cancelled: ${reason}` : task.description,
        },
      });
      const room = await tx.room.findUnique({ where: { id: task.roomId } });
      if (room && room.status !== "OCCUPIED") {
        const { start, end } = phtDayRange(phtDateKey(new Date()));
        const arrivalToday = await tx.reservation.count({
          where: {
            roomId: task.roomId,
            status: "RESERVED",
            plannedCheckInAt: { gte: start, lt: end },
          },
        });
        await tx.room.update({
          where: { id: task.roomId },
          data: { status: arrivalToday > 0 ? "RESERVED" : "AVAILABLE" },
        });
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "TASK_CANCEL",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Cancelled task: ${task.description}${reason ? ` (${reason})` : ""}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function reopenTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const taskId = text(formData, "taskId");
  const task = await prisma.roomTask.findUnique({ where: { id: taskId } });
  if (!task) return { formError: "That task no longer exists." };
  if (task.status !== "DONE" && task.status !== "CANCELLED") {
    return { formError: "Only a closed task can be reopened." };
  }

  const description =
    task.status === "CANCELLED" ? task.description.replace(/ · Cancelled: [\s\S]*$/, "") : task.description;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.roomTask.update({
        where: { id: task.id },
        data: { status: "OPEN", startedAt: null, completedAt: null, description },
      });
      const room = await tx.room.findUnique({ where: { id: task.roomId } });
      if (room && room.status !== "OCCUPIED") {
        await tx.room.update({
          where: { id: room.id },
          data: { status: task.type === "MAINTENANCE" ? "MAINTENANCE" : "CLEANING" },
        });
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "TASK_REOPEN",
    entity: "RoomTask",
    entityId: task.id,
    summary: `Reopened task: ${task.description}`,
  });
  revalidatePath("/", "layout");
  return {};
}
