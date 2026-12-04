/*
 * Seed akun kurir contoh (idempotent).
 * Jalankan dari folder server: npm run seed:courier
 *
 * Akun: wiechacahya@gmail.com / 12345678
 */

const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const prisma = new PrismaClient();

const EMAIL = "wiechacahya@gmail.com";
const PASSWORD = "12345678";

async function main() {
  const password_hash = await bcrypt.hash(PASSWORD, 10);
  const existing = await prisma.user.findUnique({ where: { email: EMAIL } });

  const user = existing
    ? await prisma.user.update({
        where: { email: EMAIL },
        data: {
          password_hash,
          user_metadata: {
            ...(existing.user_metadata || {}),
            role: "courier",
            full_name: "Wiecha Cahya",
            phone: "081234567890",
          },
        },
      })
    : await prisma.user.create({
        data: {
            id: crypto.randomUUID(),
          email: EMAIL,
          phone: "081234567890",
          password_hash,
          user_metadata: {
            role: "courier",
            full_name: "Wiecha Cahya",
            phone: "081234567890",
          },
        },
      });

  await prisma.profile.upsert({
    where: { id: user.id },
    update: {
      role: "courier",
      full_name: "Wiecha Cahya",
      phone: "081234567890",
      account_status: "active",
      updated_at: new Date(),
    },
    create: {
      id: user.id,
      role: "courier",
      full_name: "Wiecha Cahya",
      phone: "081234567890",
      account_status: "active",
    },
  });

  await prisma.courierProfile.upsert({
    where: { user_id: user.id },
    update: {
      vehicle_type: "Motor",
      vehicle_brand: "Honda Vario",
      plate_number: "L 1234 XY",
      service_area: "Surabaya",
      is_available: true,
    },
    create: {
      user_id: user.id,
      vehicle_type: "Motor",
      vehicle_brand: "Honda Vario",
      plate_number: "L 1234 XY",
      service_area: "Surabaya",
      is_available: true,
    },
  });

  console.log(`Akun kurir siap: ${EMAIL} / ${PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
