import { prisma } from "@/lib/prisma";
import { getBoardData, getHotelDetails } from "@/lib/frontdesk";
import { addDays, phtDateKey, phtDayRange } from "@/lib/time";

const DAY_MS = 24 * 60 * 60 * 1000;

function validDateKey(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return Number.isNaN(new Date(`${value}T00:00:00+08:00`).getTime()) ? null : value;
}

export function resolveReportRange(fromRaw?: string, toRaw?: string): { from: string; to: string } {
  const today = new Date();
  const defaultTo = phtDateKey(today);
  const defaultFrom = phtDateKey(addDays(today, -6));
  let from = validDateKey(fromRaw) ?? defaultFrom;
  let to = validDateKey(toRaw) ?? defaultTo;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}

export async function getAdminOverview() {
  const now = new Date();
  const { start, end } = phtDayRange(phtDateKey(now));

  const [board, revenueToday, dueOutToday, openTasks, activeStaff, activeProducts, activePlans, recentLogs] =
    await Promise.all([
      getBoardData(),
      prisma.payment.aggregate({
        where: { paidAt: { gte: start, lt: end }, voidedAt: null },
        _sum: { amountCentavos: true },
        _count: { _all: true },
      }),
      prisma.stay.count({
        where: { status: "CHECKED_IN", expectedCheckOutAt: { gte: start, lt: end } },
      }),
      prisma.roomTask.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
      prisma.user.count({ where: { active: true } }),
      prisma.product.count({ where: { active: true } }),
      prisma.ratePlan.count({ where: { active: true } }),
      prisma.auditLog.findMany({
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

  const statusCounts: Record<string, number> = {};
  for (const [, roomsOnFloor] of board.floors) {
    for (const room of roomsOnFloor) {
      statusCounts[room.status] = (statusCounts[room.status] ?? 0) + 1;
    }
  }

  return {
    now,
    stats: board.stats,
    statusCounts,
    revenueTodayCentavos: revenueToday._sum.amountCentavos ?? 0,
    paymentsToday: revenueToday._count._all,
    dueOutToday,
    openTasks,
    activeStaff,
    activeProducts,
    activePlans,
    recentLogs,
  };
}

export async function getRoomSettings() {
  const [roomTypes, rooms] = await Promise.all([
    prisma.roomType.findMany({
      include: { _count: { select: { rooms: true, ratePlans: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.room.findMany({
      include: { roomType: { select: { name: true } } },
      orderBy: [{ floor: "asc" }, { number: "asc" }],
    }),
  ]);
  return { roomTypes, rooms };
}

export async function getRatePlanSettings() {
  const [plans, roomTypes] = await Promise.all([
    prisma.ratePlan.findMany({
      include: {
        roomType: { select: { name: true } },
        blocks: { orderBy: [{ sortOrder: "asc" }, { hours: "asc" }] },
      },
      orderBy: [{ roomType: { name: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.roomType.findMany({
      select: { id: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  return { plans, roomTypes };
}

export async function getProductSettings() {
  return prisma.product.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
}

export async function getStaffSettings() {
  return prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

export { getHotelDetails };

export async function getReportData(fromKey: string, toKey: string) {
  const start = phtDayRange(fromKey).start;
  const end = phtDayRange(toKey).end;

  const [payments, voidedPayments, discounts, voidedItems, checkIns, checkOuts, overlappingStays, activeRooms] =
    await Promise.all([
      prisma.payment.findMany({
        where: { paidAt: { gte: start, lt: end }, voidedAt: null },
        select: {
          id: true,
          method: true,
          amountCentavos: true,
          reference: true,
          paidAt: true,
          stay: {
            select: {
              code: true,
              guest: { select: { fullName: true } },
              room: { select: { number: true } },
              ratePlan: { select: { name: true } },
            },
          },
          receivedBy: { select: { name: true } },
        },
        orderBy: { paidAt: "asc" },
      }),
      prisma.payment.aggregate({
        where: { voidedAt: { gte: start, lt: end } },
        _count: { _all: true },
        _sum: { amountCentavos: true },
      }),
      prisma.folioItem.aggregate({
        where: { kind: "DISCOUNT", voidedAt: null, createdAt: { gte: start, lt: end } },
        _sum: { amountCentavos: true },
      }),
      prisma.folioItem.aggregate({
        where: { voidedAt: { gte: start, lt: end } },
        _count: { _all: true },
        _sum: { amountCentavos: true },
      }),
      prisma.stay.count({ where: { checkInAt: { gte: start, lt: end } } }),
      prisma.stay.count({ where: { checkedOutAt: { gte: start, lt: end } } }),
      prisma.stay.findMany({
        where: { checkInAt: { lt: end }, OR: [{ checkedOutAt: null }, { checkedOutAt: { gt: start } }] },
        select: { checkInAt: true, checkedOutAt: true },
      }),
      prisma.room.count({ where: { active: true } }),
    ]);

  const byMethod = new Map<string, { count: number; centavos: number }>();
  const byRatePlan = new Map<string, { count: number; centavos: number }>();
  const byDay = new Map<string, { count: number; centavos: number }>();
  let totalCollected = 0;

  for (const payment of payments) {
    totalCollected += payment.amountCentavos;
    const methodEntry = byMethod.get(payment.method) ?? { count: 0, centavos: 0 };
    methodEntry.count += 1;
    methodEntry.centavos += payment.amountCentavos;
    byMethod.set(payment.method, methodEntry);

    const planName = payment.stay.ratePlan.name;
    const planEntry = byRatePlan.get(planName) ?? { count: 0, centavos: 0 };
    planEntry.count += 1;
    planEntry.centavos += payment.amountCentavos;
    byRatePlan.set(planName, planEntry);

    const dayKey = phtDateKey(payment.paidAt);
    const dayEntry = byDay.get(dayKey) ?? { count: 0, centavos: 0 };
    dayEntry.count += 1;
    dayEntry.centavos += payment.amountCentavos;
    byDay.set(dayKey, dayEntry);
  }

  const daily: { dateKey: string; count: number; centavos: number }[] = [];
  for (let day = start; day.getTime() < end.getTime(); day = addDays(day, 1)) {
    const dayKey = phtDateKey(day);
    const entry = byDay.get(dayKey);
    daily.push({ dateKey: dayKey, count: entry?.count ?? 0, centavos: entry?.centavos ?? 0 });
  }

  const dayCount = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  let roomNights = 0;
  for (const stay of overlappingStays) {
    const overlapStart = Math.max(stay.checkInAt.getTime(), start.getTime());
    const overlapEnd = Math.min((stay.checkedOutAt ?? end).getTime(), end.getTime());
    if (overlapEnd > overlapStart) {
      roomNights += Math.ceil((overlapEnd - overlapStart) / DAY_MS);
    }
  }
  const availableRoomNights = activeRooms * dayCount;
  const occupancyPct =
    availableRoomNights > 0 ? Math.min(100, Math.round((roomNights / availableRoomNights) * 1000) / 10) : 0;

  return {
    from: fromKey,
    to: toKey,
    payments,
    totalCollected,
    paymentCount: payments.length,
    byMethod: [...byMethod.entries()]
      .map(([method, entry]) => ({ method, ...entry }))
      .sort((a, b) => b.centavos - a.centavos),
    byRatePlan: [...byRatePlan.entries()]
      .map(([name, entry]) => ({ name, ...entry }))
      .sort((a, b) => b.centavos - a.centavos),
    daily,
    checkIns,
    checkOuts,
    occupancyPct,
    activeRooms,
    dayCount,
    discountCentavos: Math.abs(discounts._sum.amountCentavos ?? 0),
    voidedPaymentCount: voidedPayments._count._all,
    voidedPaymentCentavos: voidedPayments._sum.amountCentavos ?? 0,
    voidedItemCount: voidedItems._count._all,
    voidedItemCentavos: voidedItems._sum.amountCentavos ?? 0,
  };
}

export async function getShiftHistory() {
  return prisma.shift.findMany({
    include: {
      user: { select: { name: true } },
      closedBy: { select: { name: true } },
      payments: { select: { amountCentavos: true, voidedAt: true } },
    },
    orderBy: { openedAt: "desc" },
    take: 60,
  });
}

export async function getShiftDetail(id: string) {
  return prisma.shift.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true } },
      closedBy: { select: { name: true } },
      payments: {
        include: {
          stay: {
            select: {
              code: true,
              guest: { select: { fullName: true } },
              room: { select: { number: true } },
            },
          },
          receivedBy: { select: { name: true } },
          voidedBy: { select: { name: true } },
        },
        orderBy: { paidAt: "asc" },
      },
    },
  });
}

export async function getGuestsData(query: string) {
  const q = query.trim();
  const guests = await prisma.guest.findMany({
    where: q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { mobile: { contains: q } },
            { idNumber: { contains: q, mode: "insensitive" } },
            { plateNumber: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: {
      stays: {
        orderBy: { checkInAt: "desc" },
        take: 1,
        select: { checkInAt: true, status: true, room: { select: { number: true } } },
      },
      _count: { select: { stays: true, reservations: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { guests, query: q };
}

export async function getGuestDetail(id: string) {
  return prisma.guest.findUnique({
    where: { id },
    include: {
      stays: {
        include: {
          room: { select: { number: true } },
          ratePlan: { select: { name: true } },
          folioItems: { select: { amountCentavos: true, voidedAt: true } },
          payments: { select: { amountCentavos: true, voidedAt: true } },
        },
        orderBy: { checkInAt: "desc" },
        take: 25,
      },
      reservations: {
        include: { room: { select: { number: true } }, ratePlan: { select: { name: true } } },
        orderBy: { plannedCheckInAt: "desc" },
        take: 25,
      },
    },
  });
}

export async function getAuditData(staffId?: string) {
  const [staff, logs, voidedPayments, voidedFolioItems, cancelledReservations] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.auditLog.findMany({
      where: staffId ? { userId: staffId } : undefined,
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.payment.findMany({
      where: { voidedAt: { not: null } },
      include: {
        stay: {
          select: {
            code: true,
            guest: { select: { fullName: true } },
            room: { select: { number: true } },
          },
        },
        receivedBy: { select: { name: true } },
        voidedBy: { select: { name: true } },
      },
      orderBy: { voidedAt: "desc" },
      take: 25,
    }),
    prisma.folioItem.findMany({
      where: { voidedAt: { not: null } },
      include: {
        stay: {
          select: {
            code: true,
            guest: { select: { fullName: true } },
            room: { select: { number: true } },
          },
        },
        createdBy: { select: { name: true } },
        voidedBy: { select: { name: true } },
      },
      orderBy: { voidedAt: "desc" },
      take: 25,
    }),
    prisma.reservation.findMany({
      where: { status: "CANCELLED" },
      include: {
        guest: { select: { fullName: true, mobile: true } },
        room: { select: { number: true } },
        createdBy: { select: { name: true } },
      },
      orderBy: { cancelledAt: "desc" },
      take: 25,
    }),
  ]);
  return { staff, logs, voidedPayments, voidedFolioItems, cancelledReservations };
}
