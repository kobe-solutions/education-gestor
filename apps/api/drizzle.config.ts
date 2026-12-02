import { config } from 'dotenv'
import type { Config } from 'drizzle-kit'

config({ path: '../../.env' })

function resolveDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL

  const { DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD, DATABASE_NAME } = process.env
  if (!DATABASE_HOST || !DATABASE_USER || !DATABASE_PASSWORD || !DATABASE_NAME) {
    return undefined
  }

  return `postgresql://${encodeURIComponent(DATABASE_USER)}:${encodeURIComponent(DATABASE_PASSWORD)}@${DATABASE_HOST}:${DATABASE_PORT ?? '5432'}/${DATABASE_NAME}`
}

const url = resolveDatabaseUrl()

if (!url) {
  throw new Error('DATABASE_URL ou DATABASE_* são obrigatórios para migrations')
}

export default ({
  schema: './src/db/schema',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url },
}) satisfies Config
