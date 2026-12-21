"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { phtDateKey, phtDayRange } from "@/lib/time";
import { actionUser, dbError, formStateFromZod, optionalText, text, type FormState } from "./common";

const maintenanceSchema = z.object({
  roomId: z.string().min(1, "Choose a room"),
  description: z.string().trim().min(3, "Describe the problem").max(300),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
});

export async function createMaintenanceTaskAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const parsed = maintenanceSchema.safeParse({
    roomId: text(formData, "roomId"),
    description: text(formData, "description"),
    priority: text(formData, "priority"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const room = await prisma.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room) return { formError: "That room no longer exists." };
  if (room.status === "OCCUPIED") return { formError: "Check the guest out before locking the room." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.room.update({ where: { id: room.id }, data: { status: "MAINTENANCE" } });
      await tx.roomTask.create({
        data: {
          roomId: room.id,
          type: "MAINTENANCE",
          priority: parsed.data.priority,
          description: parsed.data.description,
          createdById: access.user.id,
        },
      });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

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
    data: { status: "IN_PROGRESS", startedAt: new Date(), assignedToId: access.user.id },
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

  revalidatePath("/", "layout");
  return {};
}

export async function cancelTaskAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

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

  revalidatePath("/", "layout");
  return {};
}
