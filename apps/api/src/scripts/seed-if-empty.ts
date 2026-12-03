import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { sql } from 'drizzle-orm'
import { db } from '../db'
import { schools } from '../db/schema/schools'

async function main() {
  if (process.env.SEED_ON_DEPLOY === 'false') {
    console.log('Seed automático desativado (SEED_ON_DEPLOY=false).')
    return
  }

  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(schools)
  if ((row?.count ?? 0) > 0) {
    console.log('Seed ignorado: banco já possui escolas.')
    return
  }

  console.log('Banco vazio; executando seed...')
  execFileSync(process.execPath, [resolve(__dirname, 'seed.js')], { stdio: 'inherit' })
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Falha ao executar o seed automático:', error)
    process.exit(1)
  })
