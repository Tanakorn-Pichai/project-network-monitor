import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32).default('development-only-change-me-please-32-chars'),
  APP_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/).default('0000000000000000000000000000000000000000000000000000000000000000'),
});
export const env = schema.parse(process.env);
