import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

// Create PostgreSQL connection pool
const pool = new pg.Pool({ 
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ecommerce?schema=public'
});

// Initialize Prisma adapter
const adapter = new PrismaPg(pool);

// Initialize PrismaClient with adapter (required in Prisma 7)
const prisma = new PrismaClient({ 
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error']
});

export async function dbConnection(): Promise<void> {
  try {
    await prisma.$connect();
    console.log("DB Connected Successfully");
  } catch (error) {
    console.log("DB Failed to connect", error);
    process.exit(1);
  }
}

export { prisma };
