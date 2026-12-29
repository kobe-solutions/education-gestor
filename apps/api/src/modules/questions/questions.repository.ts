import { and, asc, count, desc, eq, ilike, isNull, ne, or, sql, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { educationLevels, questions, series, subjects, teachers, topics } from '../../db/schema'
import type { ListQuestionsQuery, SaveQuestionInput } from './questions.schema'

const topicFields = {
  id: topics.id,
  schoolId: topics.schoolId,
  subjectId: topics.subjectId,
  subjectName: subjects.name,
  serieId: topics.serieId,
  serieName: series.name,
  code: topics.code,
  name: topics.name,
}

const questionFields = {
  id: questions.id,
  schoolId: questions.schoolId,
  topicId: questions.topicId,
  topicCode: topics.code,
  topicName: topics.name,
  subjectId: topics.subjectId,
  subjectName: subjects.name,
  serieName: series.name,
  authorId: questions.authorId,
  authorName: teachers.name,
  statement: questions.statement,
  statementImages: questions.statementImages,
  alternatives: questions.alternatives,
  alternativeImages: questions.alternativeImages,
  correctIndex: questions.correctIndex,
  explanation: questions.explanation,
  difficulty: questions.difficulty,
  shared: questions.shared,
  createdAt: questions.createdAt,
  updatedAt: questions.updatedAt,
}

export async function subjectExistsRepository(schoolId: string, id: string) {
  const [subject] = await db.select({ id: subjects.id }).from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, id))).limit(1)
  return !!subject
}

export async function serieExistsRepository(schoolId: string, id: string) {
  const [serie] = await db.select({ id: series.id }).from(series)
    .where(and(eq(series.schoolId, schoolId), eq(series.id, id))).limit(1)
  return !!serie
}

export async function listTopicSeriesRepository(schoolId: string) {
  return db.select({ id: series.id, name: series.name, educationLevelName: educationLevels.name }).from(series)
    .innerJoin(educationLevels, eq(series.educationLevelId, educationLevels.id))
    .where(eq(series.schoolId, schoolId))
    .orderBy(asc(educationLevels.name), asc(series.order), asc(series.name))
}

export async function listTopicsRepository(schoolId: string, subjectId?: string) {
  const conditions = [eq(topics.schoolId, schoolId)]
  if (subjectId) conditions.push(eq(topics.subjectId, subjectId))
  return db.select(topicFields).from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .leftJoin(series, eq(topics.serieId, series.id))
    .where(and(...conditions))
    .orderBy(asc(subjects.name), asc(topics.code), asc(topics.name))
}

/** Assuntos com a contagem visível, inclusive os que ainda não têm questão. */
export function listTopicSummariesQuery(schoolId: string, subjectId?: string, viewerTeacherId?: string) {
  const conditions = [eq(topics.schoolId, schoolId)]
  if (subjectId) conditions.push(eq(topics.subjectId, subjectId))
  const countOf = (condition: SQL) => sql<number>`count(${questions.id}) filter (where ${condition})`.mapWith(Number)

  return db.select({
    ...topicFields,
    easy: countOf(sql`${questions.difficulty} = 'easy'`),
    medium: countOf(sql`${questions.difficulty} = 'medium'`),
    hard: countOf(sql`${questions.difficulty} = 'hard'`),
    unset: countOf(sql`${questions.id} is not null and ${questions.difficulty} is null`),
  }).from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .leftJoin(series, eq(topics.serieId, series.id))
    .leftJoin(questions, and(
      eq(questions.topicId, topics.id),
      eq(questions.schoolId, schoolId),
      isNull(questions.deletedAt),
      visibleTo(viewerTeacherId),
    ))
    .where(and(...conditions))
    .groupBy(topics.id, subjects.name, series.name)
    .orderBy(asc(subjects.name), asc(topics.code), asc(topics.name))
}

export async function listTopicSummariesRepository(schoolId: string, subjectId?: string, viewerTeacherId?: string) {
  const rows = await listTopicSummariesQuery(schoolId, subjectId, viewerTeacherId)
  return rows.map(({ easy, medium, hard, unset, ...topic }) => ({
    ...topic,
    questionCounts: { easy, medium, hard, unset },
  }))
}

export async function findTopicRepository(schoolId: string, id: string) {
  const [topic] = await db.select(topicFields).from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .leftJoin(series, eq(topics.serieId, series.id))
    .where(and(eq(topics.schoolId, schoolId), eq(topics.id, id)))
    .limit(1)
  return topic
}

export async function findDuplicateTopicRepository(
  schoolId: string,
  input: { subjectId: string; serieId: string | null; name: string; code: string | null },
) {
  const sameName = sql`lower(${topics.name}) = lower(${input.name})`
  const [topic] = await db.select({ id: topics.id }).from(topics)
    .where(and(
      eq(topics.schoolId, schoolId),
      eq(topics.subjectId, input.subjectId),
      input.serieId ? eq(topics.serieId, input.serieId) : isNull(topics.serieId),
      input.code ? or(sameName, sql`lower(${topics.code}) = lower(${input.code})`) : sameName,
    ))
    .limit(1)
  return topic
}

export async function createTopicRepository(data: typeof topics.$inferInsert) {
  const [topic] = await db.insert(topics).values(data).returning({ id: topics.id })
  return topic
}

// O que o professor pode ver ao abrir uma questão ou ao listar autores (mesma regra de scope `all`).
function visibleTo(viewerTeacherId?: string) {
  return viewerTeacherId
    ? or(eq(questions.authorId, viewerTeacherId), eq(questions.shared, true))
    : undefined
}

/** Escopo na listagem: `all` = minhas questões ∪ compartilhadas de outros professores. */
export function teacherQuestionScopeCondition(scope: ListQuestionsQuery['scope'], viewerTeacherId: string): SQL {
  const mine = eq(questions.authorId, viewerTeacherId)
  const sharedFromColleagues = and(ne(questions.authorId, viewerTeacherId), eq(questions.shared, true))!
  if (scope === 'mine') return mine
  if (scope === 'shared') return sharedFromColleagues
  return or(mine, sharedFromColleagues)!
}

export async function listQuestionsRepository(
  schoolId: string,
  query: ListQuestionsQuery,
  viewerTeacherId?: string,
) {
  const conditions = [
    eq(questions.schoolId, schoolId),
    isNull(questions.deletedAt),
    ...(viewerTeacherId ? [teacherQuestionScopeCondition(query.scope, viewerTeacherId)] : []),
  ]
  if (query.subjectId) conditions.push(eq(topics.subjectId, query.subjectId))
  if (query.topicId) conditions.push(eq(questions.topicId, query.topicId))
  if (query.authorId) conditions.push(eq(questions.authorId, query.authorId))
  if (query.difficulty === 'unset') conditions.push(isNull(questions.difficulty))
  else if (query.difficulty) conditions.push(eq(questions.difficulty, query.difficulty))
  if (query.search) {
    const term = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
    conditions.push(or(ilike(questions.statement, term), ilike(topics.name, term), ilike(topics.code, term))!)
  }
  const where = and(...conditions)

  const [data, [{ total }]] = await Promise.all([
    db.select(questionFields).from(questions)
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .innerJoin(teachers, eq(questions.authorId, teachers.id))
      .leftJoin(series, eq(topics.serieId, series.id))
      .where(where)
      .orderBy(desc(questions.createdAt), asc(questions.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit),
    db.select({ total: count() }).from(questions)
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(where),
  ])
  return { data, total }
}

export async function listQuestionAuthorsRepository(schoolId: string, viewerTeacherId?: string) {
  return db.selectDistinct({ id: teachers.id, name: teachers.name }).from(questions)
    .innerJoin(teachers, eq(questions.authorId, teachers.id))
    .where(and(eq(questions.schoolId, schoolId), isNull(questions.deletedAt), visibleTo(viewerTeacherId)))
    .orderBy(asc(teachers.name))
}

export async function findQuestionRepository(schoolId: string, id: string, viewerTeacherId?: string) {
  const [question] = await db.select(questionFields).from(questions)
    .innerJoin(topics, eq(questions.topicId, topics.id))
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .innerJoin(teachers, eq(questions.authorId, teachers.id))
    .leftJoin(series, eq(topics.serieId, series.id))
    .where(and(
      eq(questions.schoolId, schoolId),
      eq(questions.id, id),
      isNull(questions.deletedAt),
      visibleTo(viewerTeacherId),
    ))
    .limit(1)
  return question
}

export async function createQuestionRepository(
  data: typeof questions.$inferInsert,
  executor: Pick<typeof db, 'insert'> = db,
) {
  const [question] = await executor.insert(questions).values(data).returning({ id: questions.id })
  return question
}

export async function updateOwnQuestionRepository(
  schoolId: string,
  id: string,
  authorId: string,
  data: Partial<SaveQuestionInput> & { deletedAt?: Date },
) {
  const [question] = await db.update(questions)
    .set({ ...data, updatedAt: new Date() })
    .where(and(
      eq(questions.schoolId, schoolId),
      eq(questions.id, id),
      eq(questions.authorId, authorId),
      isNull(questions.deletedAt),
    ))
    .returning({ id: questions.id })
  return question
}
