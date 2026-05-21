import { defineConfig, env } from '@prisma/config';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '..', '.env') });

export default defineConfig({
  datasource: {
    url: env('DATABASE_URL') || 'postgresql://postgres:postgres@localhost:5432/ecommerce?schema=public',
  },
});
