// Validated environment variables [A]
//
// Read env through env(), never process.env, so a missing or malformed value
// fails loudly with a clear message instead of as a confusing bug later.
//
// Validation is lazy (on first call, then cached) on purpose: `next build`
// and CI run without real secrets, and only code that actually runs at
// request time should need them.

import 'server-only';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL is required (Neon pooled connection string)' })
    .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must start with postgresql://'),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is required' })
    .min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must look like 30m, 12h or 1d')
    .default('1d'),
  APP_ORIGIN: z
    .url({ error: 'APP_ORIGIN must be a URL like http://localhost:3000' })
    .transform((v) => v.replace(/\/+$/, '')),
  // Checked by the storage service when photos are used, not at startup.
  CLOUDINARY_URL: z.string().optional(),
  STATUS_BASE_URL: z
    .url()
    .default('http://localhost:4002')
    .transform((v) => v.replace(/\/+$/, '')),
  TRUST_PROXY: z
    .enum(['true', 'false', ''])
    .optional()
    .transform((v) => v === 'true'),
  // A header the host sets to the visitor's real address. Only read with TRUST_PROXY=true.
  CLIENT_IP_HEADER: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase() || undefined),
  LOG_DIR: z.string().default('logs'),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;

  // Docker Compose passes empty values from .env as "", treat those as unset.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
  const result = schema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment variables (check the .env file):\n${problems}`);
  }
  cached = result.data;
  return cached;
}
