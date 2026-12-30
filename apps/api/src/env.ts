import { config } from 'dotenv'
import { z } from 'zod'

config({ path: '../../.env.local' })
config({ path: '../../.env' })

const envSchema = z.object({
  DATABASE_URL: z.string().optional(),
  DATABASE_HOST: z.string().optional(),
  DATABASE_PORT: z.coerce.number().int().positive().default(5432),
  DATABASE_USER: z.string().optional(),
  DATABASE_PASSWORD: z.string().optional(),
  DATABASE_NAME: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().default(3333),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_PREFIX: z.string().default(''),
  CORS_ORIGIN: z.string().default(''),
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
  MINIO_PUBLIC_READ: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().default(100),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().default(10),
  RATE_LIMIT_TIME_WINDOW: z.coerce.number().default(60000),
  FACIAL_ENGINE_URL: z.string().url().optional(),
  FACIAL_ENGINE_API_KEY: z.string().optional(),
  FACIAL_ENGINE_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  OMR_ENGINE_URL: z.string().url().optional(),
  OMR_ENGINE_API_KEY: z.string().optional(),
  OMR_ENGINE_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
})

const parsedEnv = envSchema.parse(process.env)

function resolveDatabaseUrl() {
  const { DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD, DATABASE_NAME } = parsedEnv

  if (DATABASE_HOST && DATABASE_USER && DATABASE_PASSWORD && DATABASE_NAME) {
    return `postgresql://${encodeURIComponent(DATABASE_USER)}:${encodeURIComponent(DATABASE_PASSWORD)}@${DATABASE_HOST}:${DATABASE_PORT}/${DATABASE_NAME}`
  }

  const databaseUrl = parsedEnv.DATABASE_URL?.trim()
  if (databaseUrl) {
    const result = z.string().url().safeParse(databaseUrl)
    if (!result.success) {
      throw new Error(
        'DATABASE_URL inválida. Configure DATABASE_URL ou DATABASE_HOST/DATABASE_USER/DATABASE_PASSWORD/DATABASE_NAME',
      )
    }
    return result.data
  }

  throw new Error(
    'DATABASE_URL ou DATABASE_HOST/DATABASE_USER/DATABASE_PASSWORD/DATABASE_NAME são obrigatórios',
  )
}

export const env = { ...parsedEnv, DATABASE_URL: resolveDatabaseUrl() }
