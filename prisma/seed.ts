import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const SALT_ROUNDS = 12;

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

    await prisma.roomType.upsert({
      where: { name: "Standard" },
      update: {},
      create: {
        name: "Standard",
        description: "Base room type. Adjust capacity and extra bed or person fees in the app.",
        capacity: 2,
      },
    });

    console.log(`Seeded admin ${admin.email} and the Standard room type.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
