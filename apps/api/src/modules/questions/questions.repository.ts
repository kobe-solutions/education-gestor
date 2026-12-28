import { and, asc, count, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm'
import { db } from '../../db'
import { questions, subjects, teachers, timetableSlots, topics } from '../../db/schema'
import type { ListQuestionsQuery, SaveQuestionInput } from './questions.schema'

const topicFields = {
  id: topics.id,
  schoolId: topics.schoolId,
  subjectId: topics.subjectId,
  subjectName: subjects.name,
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
  authorId: questions.authorId,
  authorName: teachers.name,
  statement: questions.statement,
  alternatives: questions.alternatives,
  correctIndex: questions.correctIndex,
  explanation: questions.explanation,
  shared: questions.shared,
  createdAt: questions.createdAt,
  updatedAt: questions.updatedAt,
}

export async function subjectExistsRepository(schoolId: string, id: string) {
  const [subject] = await db.select({ id: subjects.id }).from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, id))).limit(1)
  return !!subject
}

export async function teacherTeachesSubjectRepository(schoolId: string, teacherId: string, subjectId: string) {
  const [assignment] = await db.select({ id: timetableSlots.id }).from(timetableSlots)
    .where(and(
      eq(timetableSlots.schoolId, schoolId),
      eq(timetableSlots.teacherId, teacherId),
      eq(timetableSlots.subjectId, subjectId),
    ))
    .limit(1)
  return !!assignment
}

export async function listTopicsRepository(schoolId: string, subjectId?: string) {
  const conditions = [eq(topics.schoolId, schoolId)]
  if (subjectId) conditions.push(eq(topics.subjectId, subjectId))
  return db.select(topicFields).from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(and(...conditions))
    .orderBy(asc(subjects.name), asc(topics.code), asc(topics.name))
}

export async function findTopicRepository(schoolId: string, id: string) {
  const [topic] = await db.select(topicFields).from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(and(eq(topics.schoolId, schoolId), eq(topics.id, id)))
    .limit(1)
  return topic
}

export async function findDuplicateTopicRepository(
  schoolId: string,
  input: { subjectId: string; name: string; code: string | null },
) {
  const sameName = sql`lower(${topics.name}) = lower(${input.name})`
  const [topic] = await db.select({ id: topics.id }).from(topics)
    .where(and(
      eq(topics.schoolId, schoolId),
      eq(topics.subjectId, input.subjectId),
      input.code ? or(sameName, sql`lower(${topics.code}) = lower(${input.code})`) : sameName,
    ))
    .limit(1)
  return topic
}

export async function createTopicRepository(data: typeof topics.$inferInsert) {
  const [topic] = await db.insert(topics).values(data).returning({ id: topics.id })
  return topic
}

// `viewerTeacherId` limita ao que o professor pode ver: as próprias questões e as compartilhadas.
function visibleTo(viewerTeacherId?: string) {
  return viewerTeacherId
    ? or(eq(questions.authorId, viewerTeacherId), eq(questions.shared, true))
    : undefined
}

export async function listQuestionsRepository(
  schoolId: string,
  query: ListQuestionsQuery,
  viewerTeacherId?: string,
) {
  const conditions = [
    eq(questions.schoolId, schoolId),
    isNull(questions.deletedAt),
    visibleTo(viewerTeacherId),
  ]
  if (viewerTeacherId && query.scope === 'mine') conditions.push(eq(questions.authorId, viewerTeacherId))
  if (viewerTeacherId && query.scope === 'shared') conditions.push(ne(questions.authorId, viewerTeacherId))
  if (query.subjectId) conditions.push(eq(topics.subjectId, query.subjectId))
  if (query.topicId) conditions.push(eq(questions.topicId, query.topicId))
  if (query.authorId) conditions.push(eq(questions.authorId, query.authorId))
  if (query.search) {
    const term = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
    conditions.push(or(ilike(questions.statement, term), ilike(topics.name, term), ilike(topics.code, term)))
  }
  const where = and(...conditions)

  const [data, [{ total }]] = await Promise.all([
    db.select(questionFields).from(questions)
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .innerJoin(teachers, eq(questions.authorId, teachers.id))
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
