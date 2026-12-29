import { and, asc, count, desc, eq, exists, inArray, isNull, lte, or, sql } from 'drizzle-orm'
import type { ExamAnswer, ExamBase } from '@education-gestor/types'
import { db } from '../../db'
import {
  classStudents,
  examAnswers,
  examClasses,
  examParticipations,
  examQuestions,
  exams,
  questions,
  schoolClasses,
  series,
  students,
  subjects,
  teachers,
  timetableSlots,
  topics,
} from '../../db/schema'
import type { ListExamsQuery } from './exams.schema'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
export type Executor = typeof db | Transaction

export type ExamData = Omit<typeof exams.$inferInsert, 'id' | 'schoolId' | 'authorId' | 'createdAt' | 'updatedAt'>
export type ExamQuestionData = Omit<typeof examQuestions.$inferInsert, 'schoolId' | 'examId'>

export const examFields = {
  id: exams.id,
  kind: exams.kind,
  title: exams.title,
  subjectId: exams.subjectId,
  subjectName: subjects.name,
  serieId: exams.serieId,
  serieName: series.name,
  date: exams.date,
  authorId: exams.authorId,
  authorName: teachers.name,
  criticalMin: exams.criticalMin,
  intermediateMin: exams.intermediateMin,
  adequateMin: exams.adequateMin,
}

/** Pares turma + disciplina em que o professor leciona, segundo a grade horária. */
export async function listTeacherAssignmentsRepository(schoolId: string, teacherId: string) {
  return db.selectDistinct({ classId: timetableSlots.classId, subjectId: timetableSlots.subjectId })
    .from(timetableSlots)
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.teacherId, teacherId)))
}

// Para o professor, só valem as turmas da prova em que ele leciona a disciplina.
function hasMatchingClass(classId?: string, viewerTeacherId?: string) {
  if (!classId && !viewerTeacherId) return undefined
  return exists(
    db.select({ one: sql`1` }).from(examClasses)
      .leftJoin(timetableSlots, and(
        eq(timetableSlots.classId, examClasses.classId),
        eq(timetableSlots.schoolId, examClasses.schoolId),
        eq(timetableSlots.subjectId, exams.subjectId),
      ))
      .where(and(
        eq(examClasses.examId, exams.id),
        classId ? eq(examClasses.classId, classId) : undefined,
        viewerTeacherId ? eq(timetableSlots.teacherId, viewerTeacherId) : undefined,
      )),
  )
}

/** Lançamento em turma que a pessoa pode ver, com as mesmas regras de `hasMatchingClass`. */
export function hasMatchingResult(classId?: string, viewerTeacherId?: string) {
  return exists(
    db.select({ one: sql`1` }).from(examParticipations)
      .innerJoin(students, eq(examParticipations.studentId, students.id))
      .leftJoin(timetableSlots, and(
        eq(timetableSlots.classId, examParticipations.classId),
        eq(timetableSlots.schoolId, examParticipations.schoolId),
        eq(timetableSlots.subjectId, exams.subjectId),
      ))
      .where(and(
        eq(examParticipations.examId, exams.id),
        isNull(students.deletedAt),
        classId ? eq(examParticipations.classId, classId) : undefined,
        viewerTeacherId ? eq(timetableSlots.teacherId, viewerTeacherId) : undefined,
      )),
  )
}

export async function listExamsRepository(schoolId: string, query: ListExamsQuery, viewerTeacherId?: string) {
  const where = and(
    eq(exams.schoolId, schoolId),
    query.subjectId ? eq(exams.subjectId, query.subjectId) : undefined,
    query.serieId ? eq(exams.serieId, query.serieId) : undefined,
    query.kind ? eq(exams.kind, query.kind) : undefined,
    hasMatchingClass(query.classId, viewerTeacherId),
    query.hasResults ? hasMatchingResult(query.classId, viewerTeacherId) : undefined,
  )
  const [data, [{ total }]] = await Promise.all([
    db.select(examFields).from(exams)
      .innerJoin(subjects, eq(exams.subjectId, subjects.id))
      .leftJoin(series, eq(exams.serieId, series.id))
      .leftJoin(teachers, eq(exams.authorId, teachers.id))
      .where(where)
      .orderBy(desc(exams.date), desc(exams.createdAt), asc(exams.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit),
    db.select({ total: count() }).from(exams).where(where),
  ])
  return { data, total }
}

export async function findExamRepository(schoolId: string, id: string, executor: Executor = db) {
  const [exam] = await executor.select(examFields).from(exams)
    .innerJoin(subjects, eq(exams.subjectId, subjects.id))
    .leftJoin(series, eq(exams.serieId, series.id))
    .leftJoin(teachers, eq(exams.authorId, teachers.id))
    .where(and(eq(exams.schoolId, schoolId), eq(exams.id, id)))
    .limit(1)
  return exam
}

/** Turmas das provas, com a quantidade de lançamentos (presentes e ausentes). */
export async function listExamClassesRepository(schoolId: string, examIds: string[], executor: Executor = db) {
  if (examIds.length === 0) return []
  return executor.select({
    examId: examClasses.examId,
    id: schoolClasses.id,
    name: schoolClasses.name,
    participationCount: sql<number>`count(${examParticipations.id})::int`,
  }).from(examClasses)
    .innerJoin(schoolClasses, eq(examClasses.classId, schoolClasses.id))
    .leftJoin(examParticipations, and(
      eq(examParticipations.examId, examClasses.examId),
      eq(examParticipations.classId, examClasses.classId),
    ))
    .where(and(eq(examClasses.schoolId, schoolId), inArray(examClasses.examId, examIds)))
    .groupBy(examClasses.examId, schoolClasses.id, schoolClasses.name)
    .orderBy(asc(schoolClasses.name))
}

export async function countExamQuestionsRepository(schoolId: string, examIds: string[]) {
  if (examIds.length === 0) return []
  return db.select({ examId: examQuestions.examId, total: count() }).from(examQuestions)
    .where(and(eq(examQuestions.schoolId, schoolId), inArray(examQuestions.examId, examIds)))
    .groupBy(examQuestions.examId)
}

export async function listExamQuestionsRepository(schoolId: string, examIds: string[], executor: Executor = db) {
  if (examIds.length === 0) return []
  return executor.select({
    examId: examQuestions.examId,
    id: examQuestions.id,
    number: examQuestions.number,
    topicId: examQuestions.topicId,
    topicCode: topics.code,
    topicName: topics.name,
    alternativeCount: examQuestions.alternativeCount,
    correctIndex: examQuestions.correctIndex,
    questionId: examQuestions.questionId,
    statement: examQuestions.statement,
    statementImages: examQuestions.statementImages,
    alternatives: examQuestions.alternatives,
    alternativeImages: examQuestions.alternativeImages,
    explanation: examQuestions.explanation,
    difficulty: examQuestions.difficulty,
  }).from(examQuestions)
    .innerJoin(topics, eq(examQuestions.topicId, topics.id))
    .where(and(eq(examQuestions.schoolId, schoolId), inArray(examQuestions.examId, examIds)))
    .orderBy(asc(examQuestions.number))
}

export async function findSchoolClassIdsRepository(schoolId: string, ids: string[]) {
  const rows = await db.select({ id: schoolClasses.id }).from(schoolClasses)
    .where(and(eq(schoolClasses.schoolId, schoolId), inArray(schoolClasses.id, ids)))
  return rows.map((row) => row.id)
}

export async function findSubjectTopicIdsRepository(schoolId: string, subjectId: string, ids: string[]) {
  const rows = await db.select({ id: topics.id }).from(topics)
    .where(and(eq(topics.schoolId, schoolId), eq(topics.subjectId, subjectId), inArray(topics.id, ids)))
  return rows.map((row) => row.id)
}

/** Questões do banco que podem entrar na prova: o professor usa as próprias e as compartilhadas. */
export async function findBankQuestionsRepository(schoolId: string, ids: string[], viewerTeacherId?: string) {
  if (ids.length === 0) return []
  return db.select({
    id: questions.id,
    statement: questions.statement,
    statementImages: questions.statementImages,
    alternatives: questions.alternatives,
    alternativeImages: questions.alternativeImages,
    explanation: questions.explanation,
  }).from(questions)
    .where(and(
      eq(questions.schoolId, schoolId),
      inArray(questions.id, ids),
      isNull(questions.deletedAt),
      viewerTeacherId ? or(eq(questions.authorId, viewerTeacherId), eq(questions.shared, true)) : undefined,
    ))
}

/** Bloqueia a prova durante a operação, para que edição e lançamento de respostas não se cruzem. */
export async function withLockedExamRepository<T>(schoolId: string, id: string, run: (tx: Executor) => Promise<T>) {
  return db.transaction(async (tx) => {
    const [locked] = await tx.select({ id: exams.id }).from(exams)
      .where(and(eq(exams.schoolId, schoolId), eq(exams.id, id)))
      .for('update')
    if (!locked) throw new Error('Exam not found')
    return run(tx)
  })
}

async function insertExamClasses(tx: Executor, schoolId: string, examId: string, classIds: string[]) {
  await tx.insert(examClasses).values(classIds.map((classId) => ({ schoolId, examId, classId })))
}

async function insertExamQuestions(tx: Executor, schoolId: string, examId: string, data: ExamQuestionData[]) {
  await tx.insert(examQuestions).values(data.map((question) => ({ ...question, schoolId, examId })))
}

export async function createExamRepository(
  schoolId: string,
  authorId: string | null,
  data: ExamData,
  classIds: string[],
  questionData: ExamQuestionData[],
) {
  return db.transaction(async (tx) => {
    const [exam] = await tx.insert(exams).values({ ...data, schoolId, authorId }).returning({ id: exams.id })
    await insertExamClasses(tx, schoolId, exam.id, classIds)
    await insertExamQuestions(tx, schoolId, exam.id, questionData)
    return exam
  })
}

export async function updateExamRepository(tx: Executor, schoolId: string, id: string, data: ExamData, classIds: string[]) {
  await tx.update(exams).set({ ...data, updatedAt: new Date() })
    .where(and(eq(exams.schoolId, schoolId), eq(exams.id, id)))
  await tx.delete(examClasses).where(and(eq(examClasses.schoolId, schoolId), eq(examClasses.examId, id)))
  await insertExamClasses(tx, schoolId, id, classIds)
}

export async function replaceExamQuestionsRepository(tx: Executor, schoolId: string, examId: string, data: ExamQuestionData[]) {
  await tx.delete(examQuestions).where(and(eq(examQuestions.schoolId, schoolId), eq(examQuestions.examId, examId)))
  await insertExamQuestions(tx, schoolId, examId, data)
}

/** Correção em prova com respostas: muda só gabarito, assunto e dificuldade, sem trocar as questões de lugar. */
export async function correctExamQuestionRepository(
  tx: Executor,
  schoolId: string,
  id: string,
  data: { topicId: string; correctIndex: number; difficulty: 'easy' | 'medium' | 'hard' | null },
) {
  await tx.update(examQuestions).set(data)
    .where(and(eq(examQuestions.schoolId, schoolId), eq(examQuestions.id, id)))
}

/** Liga a questão avulsa à que acabou de ser criada no banco, sem mudar o texto dela na avaliação. */
export async function linkExamQuestionRepository(tx: Executor, schoolId: string, id: string, questionId: string) {
  await tx.update(examQuestions).set({ questionId })
    .where(and(eq(examQuestions.schoolId, schoolId), eq(examQuestions.id, id)))
}

export async function listEnrolledStudentsRepository(schoolId: string, classIds: string[], executor: Executor = db) {
  if (classIds.length === 0) return []
  return executor.select({ studentId: students.id, studentName: students.name, classId: classStudents.classId })
    .from(classStudents)
    .innerJoin(students, eq(classStudents.studentId, students.id))
    .where(and(
      eq(students.schoolId, schoolId),
      inArray(classStudents.classId, classIds),
      eq(students.enrollmentStatus, 'active'),
      isNull(students.deletedAt),
    ))
}

/** Lançamentos da prova em todas as turmas, já que o aluno pode ter mudado de turma depois dela. */
export async function listExamParticipationsRepository(schoolId: string, examId: string, executor: Executor = db) {
  return executor.select({
    id: examParticipations.id,
    studentId: examParticipations.studentId,
    studentName: students.name,
    classId: examParticipations.classId,
    status: examParticipations.status,
  }).from(examParticipations)
    .innerJoin(students, eq(examParticipations.studentId, students.id))
    .where(and(
      eq(examParticipations.schoolId, schoolId),
      eq(examParticipations.examId, examId),
      isNull(students.deletedAt),
    ))
}

/** Lançamentos de várias provas com o total de acertos, somado no banco para não trazer cada resposta. */
export async function listExamScoresRepository(schoolId: string, examIds: string[]) {
  if (examIds.length === 0) return []
  return db.select({
    examId: examParticipations.examId,
    classId: examParticipations.classId,
    studentId: examParticipations.studentId,
    status: examParticipations.status,
    correct: sql<number>`(count(*) filter (where ${examAnswers.status} = 'answered' and ${examAnswers.selectedIndex} = ${examQuestions.correctIndex}))::int`,
  }).from(examParticipations)
    .innerJoin(students, eq(examParticipations.studentId, students.id))
    .leftJoin(examAnswers, eq(examAnswers.participationId, examParticipations.id))
    .leftJoin(examQuestions, eq(examAnswers.examQuestionId, examQuestions.id))
    .where(and(
      eq(examParticipations.schoolId, schoolId),
      inArray(examParticipations.examId, examIds),
      isNull(students.deletedAt),
    ))
    .groupBy(examParticipations.id)
}

/** Avaliações da turma do mesmo tipo, disciplina e série, da mais antiga até a data da informada. */
export function listClassExamsQuery(
  schoolId: string,
  exam: Pick<ExamBase, 'kind' | 'subjectId' | 'serieId' | 'date'>,
  classId: string,
) {
  return db.select({
    id: exams.id,
    title: exams.title,
    date: exams.date,
    criticalMin: exams.criticalMin,
    intermediateMin: exams.intermediateMin,
    adequateMin: exams.adequateMin,
  }).from(exams)
    .innerJoin(examClasses, eq(examClasses.examId, exams.id))
    .where(and(
      eq(exams.schoolId, schoolId),
      eq(examClasses.classId, classId),
      eq(exams.kind, exam.kind),
      eq(exams.subjectId, exam.subjectId),
      exam.serieId ? eq(exams.serieId, exam.serieId) : isNull(exams.serieId),
      lte(exams.date, exam.date),
    ))
    .orderBy(asc(exams.date), asc(exams.createdAt), asc(exams.id))
}

export async function listClassExamsRepository(...args: Parameters<typeof listClassExamsQuery>) {
  return listClassExamsQuery(...args)
}

export async function listAnswersRepository(schoolId: string, participationIds: string[], executor: Executor = db) {
  if (participationIds.length === 0) return []
  return executor.select({
    participationId: examAnswers.participationId,
    examQuestionId: examAnswers.examQuestionId,
    status: examAnswers.status,
    selectedIndex: examAnswers.selectedIndex,
  }).from(examAnswers)
    .where(and(eq(examAnswers.schoolId, schoolId), inArray(examAnswers.participationId, participationIds)))
}

export async function replaceParticipationsRepository(
  tx: Executor,
  schoolId: string,
  examId: string,
  classId: string,
  input: { studentId: string; status: 'present' | 'absent' | 'pending'; answers: ExamAnswer[] }[],
) {
  await tx.delete(examParticipations).where(and(
    eq(examParticipations.schoolId, schoolId),
    eq(examParticipations.examId, examId),
    inArray(examParticipations.studentId, input.map((student) => student.studentId)),
  ))
  const launched = input.flatMap(({ studentId, status }) => (status === 'pending' ? [] : [{ schoolId, examId, classId, studentId, status }]))
  if (launched.length === 0) return

  const created = await tx.insert(examParticipations).values(launched)
    .returning({ id: examParticipations.id, studentId: examParticipations.studentId })
  const participationIds = new Map(created.map((row) => [row.studentId, row.id]))
  const rows = input.filter((student) => student.status === 'present').flatMap((student) =>
    student.answers.map((answer) => ({ ...answer, schoolId, participationId: participationIds.get(student.studentId)! })))
  // O Postgres aceita até 65.535 parâmetros por comando.
  for (let start = 0; start < rows.length; start += 5000) {
    await tx.insert(examAnswers).values(rows.slice(start, start + 5000))
  }
}

export async function findStudentRepository(schoolId: string, id: string) {
  const [student] = await db.select({ id: students.id, name: students.name }).from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, id), isNull(students.deletedAt)))
    .limit(1)
  return student
}

export async function listStudentClassIdsRepository(schoolId: string, studentId: string) {
  const rows = await db.select({ classId: classStudents.classId }).from(classStudents)
    .innerJoin(schoolClasses, eq(classStudents.classId, schoolClasses.id))
    .where(and(eq(schoolClasses.schoolId, schoolId), eq(classStudents.studentId, studentId)))
  return rows.map((row) => row.classId)
}

export async function listStudentExamsRepository(schoolId: string, studentId: string) {
  return db.select({
    ...examFields,
    participationId: examParticipations.id,
    classId: examParticipations.classId,
    className: schoolClasses.name,
    status: examParticipations.status,
  }).from(examParticipations)
    .innerJoin(exams, eq(examParticipations.examId, exams.id))
    .innerJoin(schoolClasses, eq(examParticipations.classId, schoolClasses.id))
    .innerJoin(subjects, eq(exams.subjectId, subjects.id))
    .leftJoin(series, eq(exams.serieId, series.id))
    .leftJoin(teachers, eq(exams.authorId, teachers.id))
    .where(and(eq(examParticipations.schoolId, schoolId), eq(examParticipations.studentId, studentId)))
    .orderBy(asc(exams.date), asc(exams.createdAt))
}

export async function deleteExamRepository(schoolId: string, id: string) {
  await db.delete(exams).where(and(eq(exams.schoolId, schoolId), eq(exams.id, id)))
}
