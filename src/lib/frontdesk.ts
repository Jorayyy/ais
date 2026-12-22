import { prisma } from "@/lib/prisma";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { phtDateKey, phtDayRange } from "@/lib/time";

export interface RoomOption {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  roomTypeName: string;
  capacity: number;
  extraBedFeeCentavos: number;
  extraPersonFeeCentavos: number;
  status: string;
  notes: string | null;
}

export interface PlanOption {
  id: string;
  roomTypeId: string;
  name: string;
  kind: "HOURLY" | "OVERNIGHT" | "PROMO";
  checkOutTime: string | null;
  graceMinutes: number;
  validFrom: string | null;
  validUntil: string | null;
  blocks: { id: string; label: string; hours: number; priceCentavos: number }[];
}

export async function getAvailableRoomOptions(): Promise<RoomOption[]> {
  const rooms = await prisma.room.findMany({
    where: { active: true, status: "AVAILABLE" },
    include: { roomType: true },
    orderBy: [{ floor: "asc" }, { number: "asc" }],
  });
  return rooms.map((room) => ({
    id: room.id,
    number: room.number,
    floor: room.floor,
    roomTypeId: room.roomTypeId,
    roomTypeName: room.roomType.name,
    capacity: room.roomType.capacity,
    extraBedFeeCentavos: room.roomType.extraBedFeeCentavos,
    extraPersonFeeCentavos: room.roomType.extraPersonFeeCentavos,
    status: room.status,
    notes: room.notes,
  }));
}

export async function getBookableRoomOptions(): Promise<RoomOption[]> {
  const rooms = await prisma.room.findMany({
    where: { active: true, status: { not: "MAINTENANCE" } },
    include: { roomType: true },
    orderBy: [{ floor: "asc" }, { number: "asc" }],
  });
  return rooms.map((room) => ({
    id: room.id,
    number: room.number,
    floor: room.floor,
    roomTypeId: room.roomTypeId,
    roomTypeName: room.roomType.name,
    capacity: room.roomType.capacity,
    extraBedFeeCentavos: room.roomType.extraBedFeeCentavos,
    extraPersonFeeCentavos: room.roomType.extraPersonFeeCentavos,
    status: room.status,
    notes: room.notes,
  }));
}

export async function getActivePlanOptions(): Promise<PlanOption[]> {
  const plans = await prisma.ratePlan.findMany({
    where: { active: true },
    include: { blocks: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { hours: "asc" }] } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return plans
    .filter((plan) => plan.blocks.length > 0)
    .map((plan) => ({
      id: plan.id,
      roomTypeId: plan.roomTypeId,
      name: plan.name,
      kind: plan.kind,
      checkOutTime: plan.checkOutTime,
      graceMinutes: plan.graceMinutes,
      validFrom: plan.validFrom ? plan.validFrom.toISOString() : null,
      validUntil: plan.validUntil ? plan.validUntil.toISOString() : null,
      blocks: plan.blocks.map((block) => ({
        id: block.id,
        label: block.label,
        hours: block.hours,
        priceCentavos: block.priceCentavos,
      })),
    }));
}

export async function getBoardData() {
  const now = new Date();
  const { start, end } = phtDayRange(phtDateKey(now));

  const [rooms, stays, arrivals, tasks] = await Promise.all([
    prisma.room.findMany({
      where: { active: true },
      include: { roomType: true },
      orderBy: [{ floor: "asc" }, { number: "asc" }],
    }),
    prisma.stay.findMany({
      where: { status: "CHECKED_IN" },
      include: {
        guest: true,
        room: true,
        folioItems: { select: { amountCentavos: true, voidedAt: true } },
        payments: { select: { amountCentavos: true, voidedAt: true } },
      },
    }),
    prisma.reservation.findMany({
      where: { status: "RESERVED", plannedCheckInAt: { gte: start, lt: end } },
      include: { guest: true, ratePlan: true },
      orderBy: { plannedCheckInAt: "asc" },
    }),
    prisma.roomTask.findMany({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      orderBy: [{ createdAt: "asc" }],
    }),
  ]);

  const stayByRoom = new Map(stays.map((stay) => [stay.roomId, stay]));
  const arrivalByRoom = new Map<string, (typeof arrivals)[number][]>();
  for (const arrival of arrivals) {
    const list = arrivalByRoom.get(arrival.roomId) ?? [];
    list.push(arrival);
    arrivalByRoom.set(arrival.roomId, list);
  }
  const taskByRoom = new Map<string, (typeof tasks)[number][]>();
  for (const task of tasks) {
    const list = taskByRoom.get(task.roomId) ?? [];
    list.push(task);
    taskByRoom.set(task.roomId, list);
  }

  const floors = new Map<number, typeof rooms>();
  for (const room of rooms) {
    const list = floors.get(room.floor) ?? [];
    list.push(room);
    floors.set(room.floor, list);
  }

  const overdue = stays
    .filter((stay) => stay.expectedCheckOutAt.getTime() < now.getTime())
    .sort((a, b) => a.expectedCheckOutAt.getTime() - b.expectedCheckOutAt.getTime());

  return {
    now,
    floors: [...floors.entries()].sort((a, b) => a[0] - b[0]),
    stayByRoom,
    arrivalByRoom,
    taskByRoom,
    overdue,
    stats: {
      total: rooms.length,
      inHouse: stays.length,
      arrivals: arrivals.length,
      available: rooms.filter((room) => room.status === "AVAILABLE").length,
      cleaning: rooms.filter((room) => room.status === "CLEANING").length,
      maintenance: rooms.filter((room) => room.status === "MAINTENANCE").length,
      balance: stays.reduce((sum, stay) => {
        const total = summarizeFolio(stay.folioItems).totalCentavos;
        return sum + Math.max(0, balanceDue(total, stay.payments));
      }, 0),
    },
  };
}

export async function getStayDetail(id: string) {
  return prisma.stay.findUnique({
    where: { id },
    include: {
      guest: true,
      room: { include: { roomType: true } },
      ratePlan: { include: { blocks: { orderBy: [{ sortOrder: "asc" }, { hours: "asc" }] } } },
      rateBlock: true,
      reservation: true,
      createdBy: { select: { name: true } },
      checkedOutBy: { select: { name: true } },
      overriddenBy: { select: { name: true } },
      folioItems: {
        include: {
          createdBy: { select: { name: true } },
          voidedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      payments: {
        include: {
          receivedBy: { select: { name: true } },
          voidedBy: { select: { name: true } },
        },
        orderBy: { paidAt: "asc" },
      },
    },
  });
}

export async function getActiveProducts() {
  return prisma.product.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function getReservationsData() {
  const now = new Date();
  const { start, end } = phtDayRange(phtDateKey(now));
  const [active, cancelled] = await Promise.all([
    prisma.reservation.findMany({
      where: { status: "RESERVED" },
      include: { guest: true, room: true, ratePlan: true, rateBlock: true },
      orderBy: { plannedCheckInAt: "asc" },
    }),
    prisma.reservation.findMany({
      where: { status: { in: ["CANCELLED", "FULFILLED", "NO_SHOW"] } },
      include: { guest: true, room: true, ratePlan: true },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
  ]);
  return { active, recent: cancelled, todayStart: start, todayEnd: end };
}

export async function getHousekeepingData() {
  const [rooms, tasks, doneTasks, staff] = await Promise.all([
    prisma.room.findMany({
      where: { active: true },
      include: { roomType: true },
      orderBy: [{ floor: "asc" }, { number: "asc" }],
    }),
    prisma.roomTask.findMany({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      include: {
        room: true,
        createdBy: { select: { name: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    }),
    prisma.roomTask.findMany({
      where: { status: { in: ["DONE", "CANCELLED"] } },
      include: { room: true, assignedTo: { select: { name: true } } },
      orderBy: { completedAt: "desc" },
      take: 8,
    }),
    prisma.user.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return { rooms, tasks, doneTasks, staff };
}

export async function getShiftReport(dateKey: string) {
  const { start, end } = phtDayRange(dateKey);
  const [payments, voidedPayments, checkIns, checkOuts, openStays, reservationsToday, openTasks] =
    await Promise.all([
      prisma.payment.findMany({
        where: { paidAt: { gte: start, lt: end }, voidedAt: null },
        include: {
          stay: { include: { guest: true, room: true } },
          receivedBy: { select: { name: true } },
        },
        orderBy: { paidAt: "asc" },
      }),
      prisma.payment.findMany({
        where: { paidAt: { gte: start, lt: end }, voidedAt: { not: null } },
        include: { stay: { include: { room: true } }, voidedBy: { select: { name: true } } },
        orderBy: { paidAt: "asc" },
      }),
      prisma.stay.findMany({
        where: { checkInAt: { gte: start, lt: end } },
        include: { guest: true, room: true },
        orderBy: { checkInAt: "asc" },
      }),
      prisma.stay.findMany({
        where: { checkedOutAt: { gte: start, lt: end } },
        include: { guest: true, room: true },
        orderBy: { checkedOutAt: "asc" },
      }),
      prisma.stay.findMany({
        where: { status: "CHECKED_IN" },
        include: {
          guest: true,
          room: true,
          folioItems: { select: { amountCentavos: true, voidedAt: true } },
          payments: { select: { amountCentavos: true, voidedAt: true } },
        },
        orderBy: { expectedCheckOutAt: "asc" },
      }),
      prisma.reservation.findMany({
        where: { status: "RESERVED", plannedCheckInAt: { gte: start, lt: end } },
        include: { guest: true, room: true },
        orderBy: { plannedCheckInAt: "asc" },
      }),
      prisma.roomTask.findMany({
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
        include: { room: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  const byMethod = new Map<string, { count: number; centavos: number }>();
  for (const payment of payments) {
    const entry = byMethod.get(payment.method) ?? { count: 0, centavos: 0 };
    entry.count += 1;
    entry.centavos += payment.amountCentavos;
    byMethod.set(payment.method, entry);
  }

  const totalCollected = payments.reduce((sum, payment) => sum + payment.amountCentavos, 0);
  const cashTenderedChange = payments.reduce((sum, payment) => sum + (payment.changeCentavos ?? 0), 0);

  const outstanding = openStays.reduce((sum, stay) => {
    const total = summarizeFolio(stay.folioItems).totalCentavos;
    return sum + Math.max(0, balanceDue(total, stay.payments));
  }, 0);

  return {
    dateKey,
    start,
    end,
    payments,
    voidedPayments,
    byMethod,
    totalCollected,
    cashTenderedChange,
    checkIns,
    checkOuts,
    openStays,
    reservationsToday,
    outstanding,
    openTasks,
  };
}

export async function getHotelDetails() {
  const hotel = await prisma.hotelSettings.findUnique({ where: { id: "default" } });
  return (
    hotel ?? {
      id: "default",
      name: "AIS Hotel",
      address: null,
      phone: null,
      email: null,
      tin: null,
      updatedAt: new Date(0),
    }
  );
}

export async function getSettingsData() {
  const [roomTypes, rooms, plans, products, staff, hotel] = await Promise.all([
    prisma.roomType.findMany({
      include: { _count: { select: { rooms: true, ratePlans: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.room.findMany({
      include: { roomType: { select: { name: true } } },
      orderBy: [{ floor: "asc" }, { number: "asc" }],
    }),
    prisma.ratePlan.findMany({
      include: {
        roomType: { select: { name: true } },
        blocks: { orderBy: [{ sortOrder: "asc" }, { hours: "asc" }] },
      },
      orderBy: [{ roomType: { name: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.product.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    getHotelDetails(),
  ]);
  return { roomTypes, rooms, plans, products, staff, hotel };
}
