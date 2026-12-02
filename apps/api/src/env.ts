import { config } from 'dotenv'
import { z } from 'zod'

config({ path: '../../.env' })

const envSchema = z.object({
  DATABASE_URL: z.union([z.string().url(), z.literal('')]).optional(),
  DATABASE_HOST: z.string().optional(),
  DATABASE_PORT: z.coerce.number().int().positive().default(5432),
  DATABASE_USER: z.string().optional(),
  DATABASE_PASSWORD: z.string().optional(),
  DATABASE_NAME: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().default(3333),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_PREFIX: z.string().default(''),
  DO_SPACES_ENDPOINT: z.string().optional(),
  DO_SPACES_BUCKET: z.string().optional(),
  DO_SPACES_REGION: z.string().default('nyc3'),
  DO_SPACES_KEY: z.string().optional(),
  DO_SPACES_SECRET: z.string().optional(),
  DO_SPACES_CDN_URL: z.string().optional(),
  MINIO_ENDPOINT: z.string().optional(),
  MINIO_BUCKET: z.string().optional(),
  MINIO_REGION: z.string().default('us-east-1'),
  MINIO_KEY: z.string().optional(),
  MINIO_SECRET: z.string().optional(),
  MINIO_PUBLIC_URL: z.string().optional(),
  MINIO_PUBLIC_READ: z.coerce.boolean().default(false),
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().default(100),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().default(10),
  RATE_LIMIT_TIME_WINDOW: z.coerce.number().default(60000),
})

const parsedEnv = envSchema.parse(process.env)

function resolveDatabaseUrl() {
  if (parsedEnv.DATABASE_URL) return parsedEnv.DATABASE_URL

  const { DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD, DATABASE_NAME } = parsedEnv
  if (!DATABASE_HOST || !DATABASE_USER || !DATABASE_PASSWORD || !DATABASE_NAME) {
    throw new Error(
      'DATABASE_URL ou DATABASE_HOST/DATABASE_USER/DATABASE_PASSWORD/DATABASE_NAME são obrigatórios',
    )
  }

  return `postgresql://${encodeURIComponent(DATABASE_USER)}:${encodeURIComponent(DATABASE_PASSWORD)}@${DATABASE_HOST}:${DATABASE_PORT}/${DATABASE_NAME}`
}

export const env = { ...parsedEnv, DATABASE_URL: resolveDatabaseUrl() }
