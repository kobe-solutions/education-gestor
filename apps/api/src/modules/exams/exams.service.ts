import type { Exam, ExamQuestion, ExamSummary } from '@education-gestor/types'
import { assertQuestionImageUrls } from '../questions/questions.images'
import { createQuestionRepository, serieExistsRepository, subjectExistsRepository } from '../questions/questions.repository'
import {
  correctExamQuestionRepository,
  countExamQuestionsRepository,
  createExamRepository,
  deleteExamRepository,
  findBankQuestionsRepository,
  findExamRepository,
  findSchoolClassIdsRepository,
  findSubjectTopicIdsRepository,
  linkExamQuestionRepository,
  listEnrolledStudentsRepository,
  listExamClassesRepository,
  listExamQuestionsRepository,
  listExamScoresRepository,
  listExamsRepository,
  listTeacherAssignmentsRepository,
  replaceExamQuestionsRepository,
  updateExamRepository,
  withLockedExamRepository,
  type ExamData,
  type ExamQuestionData,
} from './exams.repository'
import { summarizeLevels } from './exams.calculations'
import type { AddToBankInput, ListExamsQuery, SaveExamInput, SaveExamQuestionInput } from './exams.schema'

type CanTeach = (classId: string, subjectId: string) => boolean

/** `viewerTeacherId` só é informado para professores; o gestor acessa todas as turmas da escola. */
async function getClassAccess(schoolId: string, viewerTeacherId?: string): Promise<CanTeach> {
  if (!viewerTeacherId) return () => true
  const assignments = await listTeacherAssignmentsRepository(schoolId, viewerTeacherId)
  const taught = new Set(assignments.map(({ classId, subjectId }) => `${classId}:${subjectId}`))
  return (classId, subjectId) => taught.has(`${classId}:${subjectId}`)
}

function canEdit(exam: { authorId: string | null }, viewerTeacherId?: string) {
  return !viewerTeacherId || exam.authorId === viewerTeacherId
}

function toExamQuestion({ examId: _examId, ...question }: ExamQuestion & { examId: string }): ExamQuestion {
  return question
}

export async function listExamsService(schoolId: string, query: ListExamsQuery, viewerTeacherId?: string) {
  const { data, total } = await listExamsRepository(schoolId, query, viewerTeacherId)
  const ids = data.map((exam) => exam.id)
  const [canTeach, classes, questionCounts, scores] = await Promise.all([
    getClassAccess(schoolId, viewerTeacherId),
    listExamClassesRepository(schoolId, ids),
    countExamQuestionsRepository(schoolId, ids),
    listExamScoresRepository(schoolId, ids),
  ])
  const enrolled = await listEnrolledStudentsRepository(schoolId, [...new Set(classes.map((item) => item.id))])
  const summaries: ExamSummary[] = data.map((exam) => {
    const visible = classes.filter((item) => item.examId === exam.id && canTeach(item.id, exam.subjectId))
    const questionCount = questionCounts.find((item) => item.examId === exam.id)?.total ?? 0
    const examScores = scores.filter((item) => item.examId === exam.id)
    const launchedIds = new Set(examScores.map((item) => item.studentId))
    return {
      ...exam,
      questionCount,
      classes: visible.map(({ id, name }) => {
        const classScores = examScores.filter((item) => item.classId === id)
        const present = classScores.filter((item) => item.status === 'present')
        const pending = enrolled.filter((item) => item.classId === id && !launchedIds.has(item.studentId)).length
        return {
          id,
          name,
          total: classScores.length + pending,
          absent: classScores.length - present.length,
          ...summarizeLevels(present.map((item) => item.correct), questionCount, exam),
        }
      }),
      canEdit: canEdit(exam, viewerTeacherId),
    }
  })
  return { data: summaries, total }
}

export async function getExamService(schoolId: string, id: string, viewerTeacherId?: string): Promise<Exam> {
  const exam = await findExamRepository(schoolId, id)
  if (!exam) throw new Error('Exam not found')
  const [canTeach, classes, questions] = await Promise.all([
    getClassAccess(schoolId, viewerTeacherId),
    listExamClassesRepository(schoolId, [id]),
    listExamQuestionsRepository(schoolId, [id]),
  ])
  if (!classes.some((item) => canTeach(item.id, exam.subjectId))) throw new Error('Exam not found')

  return {
    ...exam,
    classes: classes.map((item) => ({
      id: item.id,
      name: item.name,
      canAccess: canTeach(item.id, exam.subjectId),
      hasAnswers: item.participationCount > 0,
    })),
    questions: questions.map(toExamQuestion),
    hasAnswers: classes.some((item) => item.participationCount > 0),
    canEdit: canEdit(exam, viewerTeacherId),
  }
}

function toExamData(input: SaveExamInput): ExamData {
  const { classIds: _classIds, questions: _questions, ...data } = input
  return data
}

/** Confere se tudo o que a prova referencia é da mesma escola e disciplina. */
async function ensureReferences(schoolId: string, input: SaveExamInput) {
  const topicIds = [...new Set(input.questions.map((question) => question.topicId))]
  if (!(await subjectExistsRepository(schoolId, input.subjectId))) throw new Error('Subject not found')
  if (input.serieId && !(await serieExistsRepository(schoolId, input.serieId))) throw new Error('Serie not found')
  if ((await findSchoolClassIdsRepository(schoolId, input.classIds)).length !== input.classIds.length) {
    throw new Error('Class not found')
  }
  if ((await findSubjectTopicIdsRepository(schoolId, input.subjectId, topicIds)).length !== topicIds.length) {
    throw new Error('Topic not found')
  }
}

/** Questões do banco são copiadas ao entrar na avaliação e mantêm a cópia; as outras usam o texto enviado. */
async function buildQuestions(
  schoolId: string,
  inputs: SaveExamQuestionInput[],
  existing: ExamQuestion[],
  viewerTeacherId?: string,
): Promise<ExamQuestionData[]> {
  const current = new Map(existing.map((question) => [question.id, question]))
  if (inputs.some((input) => input.id && !current.has(input.id))) throw new Error('Question not found')

  const keepsCopy = (input: SaveExamQuestionInput) =>
    !!input.id && !!input.questionId && current.get(input.id)?.questionId === input.questionId
  const bankIds = [...new Set(inputs.flatMap((input) => (input.questionId && !keepsCopy(input) ? [input.questionId] : [])))]
  const bank = new Map((await findBankQuestionsRepository(schoolId, bankIds, viewerTeacherId)).map((item) => [item.id, item]))
  if (bankIds.some((id) => !bank.has(id))) throw new Error('Question not found')

  return inputs.map((input, index) => {
    const source = !input.questionId ? input : keepsCopy(input) ? current.get(input.id!) : bank.get(input.questionId)
    const alternatives = source?.alternatives ?? null
    if (alternatives && alternatives.length !== input.alternativeCount) throw new Error('Invalid alternative count')
    const rawAlternativeImages = source?.alternativeImages ?? []
    const alternativeImages = alternatives
      ? alternatives.map((_, altIndex) => rawAlternativeImages[altIndex] ?? null)
      : []
    return {
      ...(input.id && { id: input.id }),
      number: index + 1,
      topicId: input.topicId,
      alternativeCount: input.alternativeCount,
      correctIndex: input.correctIndex,
      questionId: input.questionId,
      statement: source?.statement ?? null,
      statementImages: source?.statementImages ?? [],
      alternatives,
      alternativeImages,
      explanation: source?.explanation ?? null,
      difficulty: input.difficulty ?? null,
    }
  })
}

function assertStandaloneExamImages(schoolId: string, authorTeacherId: string | undefined, inputs: SaveExamQuestionInput[]) {
  if (!authorTeacherId) return
  for (const question of inputs) {
    if (question.questionId || question.statement === null) continue
    assertQuestionImageUrls(
      [...(question.statementImages ?? []), ...(question.alternativeImages ?? [])],
      schoolId,
      authorTeacherId,
    )
  }
}

export async function createExamService(schoolId: string, input: SaveExamInput, authorTeacherId?: string) {
  await ensureReferences(schoolId, input)
  assertStandaloneExamImages(schoolId, authorTeacherId, input.questions)
  const canTeach = await getClassAccess(schoolId, authorTeacherId)
  if (!input.classIds.every((classId) => canTeach(classId, input.subjectId))) throw new Error('Class not taught by teacher')
  const questions = await buildQuestions(schoolId, input.questions, [], authorTeacherId)
  const { id } = await createExamRepository(schoolId, authorTeacherId ?? null, toExamData(input), input.classIds, questions)
  return getExamService(schoolId, id, authorTeacherId)
}

function hasSameText(input: SaveExamQuestionInput, question: ExamQuestion) {
  return input.statement === question.statement
    && input.explanation === question.explanation
    && (input.alternatives ?? []).join('\0') === (question.alternatives ?? []).join('\0')
    && (input.statementImages ?? []).join('\0') === (question.statementImages ?? []).join('\0')
    && (input.alternativeImages ?? []).join('\0') === (question.alternativeImages ?? []).join('\0')
}

function ensureOnlyCorrections(input: SaveExamInput, subjectId: string, existing: ExamQuestion[]) {
  if (input.subjectId !== subjectId) throw new Error('Exam has answers')
  const sameQuestions = input.questions.length === existing.length && existing.every((question, index) => {
    const next = input.questions[index]
    return next.id === question.id
      && next.alternativeCount === question.alternativeCount
      && next.questionId === question.questionId
      && (question.questionId !== null || hasSameText(next, question))
  })
  if (!sameQuestions) throw new Error('Exam has answers')
}

export async function updateExamService(schoolId: string, id: string, input: SaveExamInput, viewerTeacherId?: string) {
  const visible = await getExamService(schoolId, id, viewerTeacherId)
  if (!visible.canEdit) throw new Error('Exam belongs to another author')
  await ensureReferences(schoolId, input)
  const canTeach = await getClassAccess(schoolId, viewerTeacherId)

  await withLockedExamRepository(schoolId, id, async (tx) => {
    const exam = await findExamRepository(schoolId, id, tx)
    if (!exam) throw new Error('Exam not found')
    const classes = await listExamClassesRepository(schoolId, [id], tx)
    const existing = (await listExamQuestionsRepository(schoolId, [id], tx)).map(toExamQuestion)

    // Turmas incluídas antes pelo gestor podem ficar; as novas precisam ser do professor.
    const keptClassIds = exam.subjectId === input.subjectId ? classes.map((item) => item.id) : []
    if (!input.classIds.every((classId) => keptClassIds.includes(classId) || canTeach(classId, input.subjectId))) {
      throw new Error('Class not taught by teacher')
    }
    if (classes.some((item) => item.participationCount > 0 && !input.classIds.includes(item.id))) {
      throw new Error('Class has answers')
    }

    if (classes.some((item) => item.participationCount > 0)) {
      assertStandaloneExamImages(schoolId, viewerTeacherId, input.questions)
      ensureOnlyCorrections(input, exam.subjectId, existing)
      await updateExamRepository(tx, schoolId, id, toExamData(input), input.classIds)
      for (const [index, question] of existing.entries()) {
        const { topicId, correctIndex } = input.questions[index]
        const difficulty = input.questions[index].difficulty ?? null
        if (topicId !== question.topicId || correctIndex !== question.correctIndex || difficulty !== question.difficulty) {
          await correctExamQuestionRepository(tx, schoolId, question.id, { topicId, correctIndex, difficulty })
        }
      }
      return
    }

    assertStandaloneExamImages(schoolId, viewerTeacherId, input.questions)
    const questions = await buildQuestions(schoolId, input.questions, existing, viewerTeacherId)
    await updateExamRepository(tx, schoolId, id, toExamData(input), input.classIds)
    await replaceExamQuestionsRepository(tx, schoolId, id, questions)
  })
  return getExamService(schoolId, id, viewerTeacherId)
}

/** Cria no banco as questões avulsas já salvas. Só o professor autor pode, porque o banco exige um professor. */
export async function addExamQuestionsToBankService(
  schoolId: string,
  id: string,
  input: AddToBankInput,
  viewerTeacherId?: string,
) {
  const visible = await getExamService(schoolId, id, viewerTeacherId)
  if (!viewerTeacherId || visible.authorId !== viewerTeacherId) throw new Error('Only the author can add to bank')

  const questionIds = await withLockedExamRepository(schoolId, id, async (tx) => {
    const existing = new Map((await listExamQuestionsRepository(schoolId, [id], tx)).map((question) => [question.id, question]))
    const created: string[] = []
    for (const examQuestionId of input.examQuestionIds) {
      const question = existing.get(examQuestionId)
      if (!question) throw new Error('Question not found')
      if (question.questionId) throw new Error('Question already in bank')
      if (!question.statement || !question.alternatives) throw new Error('Question has no text')
      const {
        topicId, statement, statementImages, alternatives, alternativeImages, correctIndex, explanation, difficulty,
      } = question
      const bankQuestion = await createQuestionRepository(
        {
          schoolId,
          authorId: viewerTeacherId,
          topicId,
          statement,
          statementImages: statementImages ?? [],
          alternatives,
          alternativeImages: alternativeImages ?? [],
          correctIndex,
          explanation,
          difficulty,
          shared: input.shared,
        },
        tx,
      )
      await linkExamQuestionRepository(tx, schoolId, examQuestionId, bankQuestion.id)
      created.push(bankQuestion.id)
    }
    return created
  })
  return { exam: await getExamService(schoolId, id, viewerTeacherId), questionIds }
}

export async function deleteExamService(schoolId: string, id: string, viewerTeacherId?: string) {
  const exam = await getExamService(schoolId, id, viewerTeacherId)
  if (!exam.canEdit) throw new Error('Exam belongs to another author')
  await deleteExamRepository(schoolId, id)
}
