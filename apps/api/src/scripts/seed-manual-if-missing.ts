import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { schools } from '../db/schema/schools'

const SCHOOL_SLUG = 'escola-teste-manual'

async function main() {
  if (process.env.SEED_MANUAL_ON_DEPLOY !== 'true') {
    console.log('Seed manual desativado (SEED_MANUAL_ON_DEPLOY != true).')
    return
  }

  const [existingSchool] = await db
    .select({ id: schools.id })
    .from(schools)
    .where(eq(schools.slug, SCHOOL_SLUG))
    .limit(1)

  if (existingSchool) {
    console.log('Seed manual ignorado: escola de teste já existe.')
    return
  }

  console.log('Escola de teste manual ausente; executando seed manual...')
  execFileSync(process.execPath, [resolve(__dirname, 'seed-manual.js')], { stdio: 'inherit' })
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Falha ao executar o seed manual automático:', error)
    process.exit(1)
  })
