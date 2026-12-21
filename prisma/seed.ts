import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const SALT_ROUNDS = 12;

const roomTypes = [
  {
    name: "Standard",
    description: "Budget room for 2 guests.",
    capacity: 2,
    extraBedFeeCentavos: 30_000,
    extraPersonFeeCentavos: 25_000,
    sortOrder: 0,
  },
  {
    name: "Deluxe",
    description: "Extra space for up to 3 guests.",
    capacity: 3,
    extraBedFeeCentavos: 30_000,
    extraPersonFeeCentavos: 25_000,
    sortOrder: 1,
  },
  {
    name: "Family",
    description: "Large room for up to 4 guests.",
    capacity: 4,
    extraBedFeeCentavos: 30_000,
    extraPersonFeeCentavos: 25_000,
    sortOrder: 2,
  },
];

const rooms = [
  { number: "101", floor: 1, type: "Standard" },
  { number: "102", floor: 1, type: "Standard" },
  { number: "103", floor: 1, type: "Standard" },
  { number: "104", floor: 1, type: "Standard" },
  { number: "105", floor: 1, type: "Standard" },
  { number: "106", floor: 1, type: "Standard" },
  { number: "201", floor: 2, type: "Deluxe" },
  { number: "202", floor: 2, type: "Deluxe" },
  { number: "203", floor: 2, type: "Deluxe" },
  { number: "204", floor: 2, type: "Deluxe" },
  { number: "205", floor: 2, type: "Family" },
  { number: "206", floor: 2, type: "Family" },
];

const plans = [
  {
    type: "Standard",
    name: "Overnight",
    kind: "OVERNIGHT" as const,
    checkOutTime: "12:00",
    blocks: [{ label: "Overnight", hours: 24, priceCentavos: 89_900 }],
  },
  {
    type: "Standard",
    name: "Hourly",
    kind: "HOURLY" as const,
    checkOutTime: null,
    blocks: [
      { label: "3 hours", hours: 3, priceCentavos: 34_900 },
      { label: "6 hours", hours: 6, priceCentavos: 54_900 },
      { label: "12 hours", hours: 12, priceCentavos: 74_900 },
    ],
  },
  {
    type: "Deluxe",
    name: "Overnight",
    kind: "OVERNIGHT" as const,
    checkOutTime: "12:00",
    blocks: [{ label: "Overnight", hours: 24, priceCentavos: 119_900 }],
  },
  {
    type: "Deluxe",
    name: "Hourly",
    kind: "HOURLY" as const,
    checkOutTime: null,
    blocks: [
      { label: "3 hours", hours: 3, priceCentavos: 44_900 },
      { label: "6 hours", hours: 6, priceCentavos: 69_900 },
      { label: "12 hours", hours: 12, priceCentavos: 94_900 },
    ],
  },
  {
    type: "Family",
    name: "Overnight",
    kind: "OVERNIGHT" as const,
    checkOutTime: "12:00",
    blocks: [{ label: "Overnight", hours: 24, priceCentavos: 159_900 }],
  },
  {
    type: "Family",
    name: "Hourly",
    kind: "HOURLY" as const,
    checkOutTime: null,
    blocks: [
      { label: "3 hours", hours: 3, priceCentavos: 59_900 },
      { label: "6 hours", hours: 6, priceCentavos: 89_900 },
      { label: "12 hours", hours: 12, priceCentavos: 124_900 },
    ],
  },
];

const products = [
  { name: "Bottled water", category: "WATER" as const, priceCentavos: 2_500 },
  { name: "Instant coffee", category: "OTHER" as const, priceCentavos: 2_500 },
  { name: "Cup noodles", category: "SNACKS" as const, priceCentavos: 3_500 },
  { name: "Soft drinks", category: "SNACKS" as const, priceCentavos: 4_000 },
  { name: "Snack chips", category: "SNACKS" as const, priceCentavos: 3_000 },
  { name: "Toothbrush kit", category: "TOILETRIES" as const, priceCentavos: 3_000 },
  { name: "Soap and shampoo", category: "TOILETRIES" as const, priceCentavos: 2_000 },
];

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Set DIRECT_URL (preferred) or DATABASE_URL before seeding.");
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@aishotel.ph").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Set SEED_ADMIN_PASSWORD (at least 8 characters) before seeding.");
  }

  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

  try {
    const [stayCount, reservationCount] = await Promise.all([
      prisma.stay.count(),
      prisma.reservation.count(),
    ]);
    if (stayCount > 0 || reservationCount > 0) {
      throw new Error("This database has booking history. Clear stays and reservations before reseeding inventory.");
    }

    const admin = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name: "AIS Hotel Admin",
        email,
        passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
        role: "ADMIN",
      },
    });

    await prisma.room.deleteMany();
    await prisma.ratePlan.deleteMany();
    await prisma.product.deleteMany();
    await prisma.roomType.deleteMany();

    const typeIds = new Map<string, string>();
    for (const type of roomTypes) {
      const created = await prisma.roomType.create({ data: type });
      typeIds.set(created.name, created.id);
    }

    await prisma.room.createMany({
      data: rooms.map((room) => ({
        number: room.number,
        floor: room.floor,
        roomTypeId: typeIds.get(room.type)!,
      })),
    });

    for (const plan of plans) {
      await prisma.ratePlan.create({
        data: {
          roomTypeId: typeIds.get(plan.type)!,
          name: plan.name,
          kind: plan.kind,
          checkOutTime: plan.checkOutTime,
          graceMinutes: 15,
          blocks: { create: plan.blocks.map((block, index) => ({ ...block, sortOrder: index })) },
        },
      });
    }

    await prisma.product.createMany({ data: products });

    console.log(
      `Seeded ${roomTypes.length} room types, ${rooms.length} rooms, ${plans.length} rate plans, ${products.length} products, and admin ${admin.email}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
