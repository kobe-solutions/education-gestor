import 'dotenv/config'
import { and, eq, isNull, like } from 'drizzle-orm'
import { db } from '../db'
import { questions } from '../db/schema/questions'
import { schools } from '../db/schema/schools'
import { subjects } from '../db/schema/subjects'
import { teachers } from '../db/schema/teachers'
import { topics } from '../db/schema/topics'

const QUESTION_COUNT_PER_SCHOOL = 12
const SEED_PREFIX = '[SEED-QUESTIONS]'
const STATEMENTS = [
  'Qual opção parece combinar melhor com o assunto de teste?',
  'Escolha uma alternativa qualquer para este exemplo de teste.',
  'Qual item foi colocado aqui só para testar a lista?',
  'Questão automática de demonstração: marque uma resposta.',
  'Qual alternativa deve aparecer como correta nesta questão de teste?',
  'Exemplo aleatório para conferir os filtros do banco de questões.',
]
const ALTERNATIVES = [
  ['Opção azul', 'Resposta de teste', 'Talvez esta', 'Nenhuma ideia'],
  ['Resposta A', 'Resposta B', 'Resposta C'],
  ['Banana', 'Caderno', 'Nuvem', 'Quinta-feira'],
  ['Um exemplo', 'Outro exemplo', 'Mais um exemplo'],
  ['Teste 1', 'Teste 2', 'Teste 3', 'Teste 4', 'Teste 5'],
]

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

async function main() {
  const schoolRows = await db.select({ id: schools.id, name: schools.name }).from(schools).where(isNull(schools.deletedAt))
  if (schoolRows.length === 0) {
    console.log('Nenhuma escola encontrada. Rode o seed principal primeiro.')
    return
  }

  let insertedTotal = 0

  for (const school of schoolRows) {
    const [alreadySeeded] = await db.select({ id: questions.id }).from(questions)
      .where(and(eq(questions.schoolId, school.id), like(questions.statement, `${SEED_PREFIX}%`)))
      .limit(1)

    if (alreadySeeded) {
      console.log(`Pulando ${school.name}: questões deste seed já existem.`)
      continue
    }

    const schoolTeachers = await db.select({ id: teachers.id }).from(teachers)
      .where(and(eq(teachers.schoolId, school.id), isNull(teachers.deletedAt)))
    if (schoolTeachers.length === 0) {
      console.log(`Pulando ${school.name}: nenhum professor cadastrado.`)
      continue
    }

    let schoolTopics = await db.select({ id: topics.id }).from(topics).where(eq(topics.schoolId, school.id))
    if (schoolTopics.length === 0) {
      const schoolSubjects = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.schoolId, school.id))
      if (schoolSubjects.length === 0) {
        console.log(`Pulando ${school.name}: nenhum assunto ou disciplina cadastrado.`)
        continue
      }

      schoolTopics = await db.insert(topics).values(schoolSubjects.map((subject) => ({
        schoolId: school.id,
        subjectId: subject.id,
        code: 'SEED_TESTE',
        name: 'Assunto de teste',
      }))).returning({ id: topics.id })
    }

    const rows = Array.from({ length: QUESTION_COUNT_PER_SCHOOL }, (_, index) => {
      const alternatives = pick(ALTERNATIVES)
      const correctIndex = Math.floor(Math.random() * alternatives.length)
      const number = String(index + 1).padStart(2, '0')

      return {
        schoolId: school.id,
        topicId: pick(schoolTopics).id,
        authorId: schoolTeachers[index % schoolTeachers.length].id,
        statement: `${SEED_PREFIX} ${number} — ${pick(STATEMENTS)}`,
        alternatives,
        correctIndex,
        explanation: 'Conteúdo aleatório criado apenas para testes.',
        shared: Math.random() >= 0.5,
      }
    })

    await db.insert(questions).values(rows)
    insertedTotal += rows.length
    console.log(`Criadas ${rows.length} questões de teste para ${school.name}.`)
  }

  console.log(`Seed concluído: ${insertedTotal} questões criadas.`)
}

main().then(() => process.exit(0)).catch((error: unknown) => {
  console.error('Falha ao criar questões de teste:', error)
  process.exit(1)
})
