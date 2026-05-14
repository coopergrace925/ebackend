import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function dbConnection() {
  try {
    await prisma.$connect();
    console.log("DB Connected Successfully");
  } catch (error) {
    console.log("DB Failed to connect", error);
    process.exit(1);
  }
}

export { prisma };

