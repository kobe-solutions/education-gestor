import type {
  Exam,
  ExamAnswer,
  ExamEvolutionComparison,
  ExamEvolutionStudentPoint,
  ExamEvolutionStudentRow,
  ExamEvolutionTopicRow,
  ExamResults,
  ExamStudentAnswers,
  ExamStudentResult,
  StudentExamHistory,
} from '@education-gestor/types'
import { calculateResults, calculateScore, compareTopics, summarizeLevels } from './exams.calculations'
import {
  countExamQuestionsRepository,
  findStudentRepository,
  listAnswersRepository,
  listClassExamsRepository,
  listEnrolledStudentsRepository,
  listExamParticipationsRepository,
  listExamQuestionsRepository,
  listExamScoresRepository,
  findExamRepository,
  listStudentClassIdsRepository,
  listStudentExamsRepository,
  listTeacherAssignmentsRepository,
  listExamClassesRepository,
  replaceParticipationsRepository,
  withLockedExamRepository,
  type Executor,
} from './exams.repository'
import { getExamService } from './exams.service'
import type { SaveExamAnswersInput } from './exams.schema'

const HISTORY_LIMIT = 5

type RosterStudent = Omit<ExamStudentResult, 'score' | 'previous'>

function groupAnswers(rows: (ExamAnswer & { participationId: string })[]) {
  const groups = new Map<string, ExamAnswer[]>()
  for (const { participationId, ...answer } of rows) {
    groups.set(participationId, [...(groups.get(participationId) ?? []), answer])
  }
  return groups
}

/**
 * Alunos com lançamento nestas turmas e os matriculados que ainda não têm nenhum.
 * Quem fez a prova em outra turma continua nela, mesmo que tenha mudado de matrícula.
 */
async function loadRoster(
  schoolId: string,
  examId: string,
  classes: { id: string; name: string }[],
  executor?: Executor,
): Promise<RosterStudent[]> {
  const classNames = new Map(classes.map((item) => [item.id, item.name]))
  const enrolled = await listEnrolledStudentsRepository(schoolId, [...classNames.keys()], executor)
  const participations = await listExamParticipationsRepository(schoolId, examId, executor)
  const launched = participations.filter((item) => classNames.has(item.classId))
  const answers = groupAnswers(await listAnswersRepository(schoolId, launched.map((item) => item.id), executor))

  const roster = new Map<string, RosterStudent>()
  for (const { id, studentId, studentName, classId, status } of launched) {
    roster.set(studentId, { studentId, studentName, classId, className: classNames.get(classId)!, status, answers: answers.get(id) ?? [] })
  }
  const withParticipation = new Set(participations.map((item) => item.studentId))
  for (const { studentId, studentName, classId } of enrolled) {
    if (withParticipation.has(studentId) || roster.has(studentId)) continue
    roster.set(studentId, { studentId, studentName, classId, className: classNames.get(classId)!, status: 'pending', answers: [] })
  }
  return [...roster.values()].sort((a, b) =>
    a.className.localeCompare(b.className, 'pt-BR') || a.studentName.localeCompare(b.studentName, 'pt-BR'))
}

function getAccessibleClass(exam: Exam, classId: string) {
  const examClass = exam.classes.find((item) => item.id === classId && item.canAccess)
  if (!examClass) throw new Error('Class not found')
  return examClass
}

function toStudentAnswers({ classId: _classId, className: _className, ...student }: RosterStudent): ExamStudentAnswers {
  return student
}

export async function getClassAnswersService(schoolId: string, examId: string, classId: string, viewerTeacherId?: string) {
  const exam = await getExamService(schoolId, examId, viewerTeacherId)
  const roster = await loadRoster(schoolId, examId, [getAccessibleClass(exam, classId)])
  return { students: roster.map(toStudentAnswers) }
}

export async function saveClassAnswersService(
  schoolId: string,
  examId: string,
  classId: string,
  input: SaveExamAnswersInput,
  viewerTeacherId?: string,
) {
  const exam = await getExamService(schoolId, examId, viewerTeacherId)
  getAccessibleClass(exam, classId)

  await withLockedExamRepository(schoolId, examId, async (tx) => {
    const lockedExam = await findExamRepository(schoolId, examId, tx)
    const currentClasses = await listExamClassesRepository(schoolId, [examId], tx)
    const currentClass = currentClasses.find((item) => item.id === classId)
    if (!lockedExam || !currentClass) throw new Error('Class not found')
    if (viewerTeacherId) {
      const assignments = await listTeacherAssignmentsRepository(schoolId, viewerTeacherId, tx)
      if (!assignments.some((item) => item.classId === classId && item.subjectId === lockedExam.subjectId)) {
        throw new Error('Class not found')
      }
    }

    const questions = await listExamQuestionsRepository(schoolId, [examId], tx)
    const questionsById = new Map(questions.map((question) => [question.id, question]))
    const roster = await loadRoster(schoolId, examId, [currentClass], tx)
    const studentIds = new Set(roster.map((student) => student.studentId))
    if (input.students.some((student) => !studentIds.has(student.studentId))) throw new Error('Student not found')

    const complete = input.students.map((student) => {
      for (const answer of student.answers) {
        const question = questionsById.get(answer.examQuestionId)
        if (!question || (answer.selectedIndex ?? 0) >= question.alternativeCount) throw new Error('Invalid answer')
      }
      // Tudo em branco é "sem respostas lançadas": fica fora das médias, sem nota zero.
      const status = student.status === 'present' && !student.answers.some((answer) => answer.status !== 'blank') ? 'pending' : student.status
      const given = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
      return {
        ...student,
        status,
        answers: questions.map((question): ExamAnswer =>
          given.get(question.id) ?? { examQuestionId: question.id, status: 'blank', selectedIndex: null }),
      }
    })
    await replaceParticipationsRepository(tx, schoolId, examId, classId, complete)
  })
  return getClassAnswersService(schoolId, examId, classId, viewerTeacherId)
}

/** Resultados da turma nesta avaliação e nas anteriores do mesmo tipo e disciplina. */
async function loadHistory(schoolId: string, exam: Exam, classId: string) {
  const classExams = await listClassExamsRepository(schoolId, exam, classId)
  const untilThis = classExams.slice(0, classExams.findIndex((item) => item.id === exam.id) + 1)
  const ids = untilThis.map((item) => item.id)
  const [scores, questionCounts] = await Promise.all([
    listExamScoresRepository(schoolId, ids),
    countExamQuestionsRepository(schoolId, ids),
  ])
  const items = untilThis.map(({ id, title, date, ...thresholds }) => {
    const total = questionCounts.find((item) => item.examId === id)?.total ?? 0
    const present = scores.filter((item) => item.examId === id && item.classId === classId && item.status === 'present')
    return { id, title, date, total, scores: present, ...summarizeLevels(present.map((item) => item.correct), total, thresholds) }
  }).filter((item) => item.id === exam.id || item.present > 0)

  const previous = items.at(-2)
  return {
    history: items.slice(-HISTORY_LIMIT).map(({ total: _total, scores: _scores, ...item }) => item),
    previousScores: new Map(previous?.scores.map(({ studentId, correct }) => [studentId, { correct, total: previous.total }])),
  }
}

function examsComparable(a: Exam, b: Exam) {
  return a.kind === b.kind && a.subjectId === b.subjectId
}

/** Compara várias avaliações da mesma turma, disciplina e tipo. */
export async function compareExamsService(
  schoolId: string,
  classId: string,
  examIds: string[],
  viewerTeacherId?: string,
): Promise<ExamEvolutionComparison> {
  const uniqueIds = [...new Set(examIds)]
  if (uniqueIds.length !== examIds.length || uniqueIds.length < 2) throw new Error('Invalid compare selection')

  const loaded = await Promise.all(uniqueIds.map((id) => getExamService(schoolId, id, viewerTeacherId)))
  const reference = loaded[0]
  if (!loaded.every((exam) => examsComparable(exam, reference))) throw new Error('Exams not comparable')

  const sorted = [...loaded].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'pt-BR'))
  let className = ''
  const snapshots: ExamEvolutionComparison['exams'] = []
  const studentMap = new Map<string, ExamEvolutionStudentRow>()
  const topicMap = new Map<string, ExamEvolutionTopicRow>()

  for (const exam of sorted) {
    const examClass = getAccessibleClass(exam, classId)
    className = examClass.name
    const roster = await loadRoster(schoolId, exam.id, [examClass])
    const calculated = calculateResults(
      exam.questions,
      roster.map((student) => ({ ...student, previous: null })),
      exam,
    )
    snapshots.push({
      id: exam.id,
      title: exam.title,
      date: exam.date,
      kind: exam.kind,
      subjectName: exam.subjectName,
      questionCount: exam.questions.length,
      summary: calculated.summary,
      topics: calculated.topics,
      difficulties: calculated.difficulties,
    })

    for (const student of calculated.students) {
      const point: ExamEvolutionStudentPoint = {
        examId: exam.id,
        status: student.status,
        correct: student.score?.correct ?? null,
        total: student.score?.total ?? null,
        percent: student.score && student.score.total > 0
          ? Math.round((student.score.correct / student.score.total) * 1000) / 10
          : null,
        grade: student.score?.grade ?? null,
        level: student.score?.level ?? null,
      }
      const row = studentMap.get(student.studentId) ?? {
        studentId: student.studentId,
        studentName: student.studentName,
        exams: [],
        deltaPercent: null,
      }
      row.exams.push(point)
      studentMap.set(student.studentId, row)
    }

    for (const topic of calculated.topics) {
      const row = topicMap.get(topic.topicId) ?? {
        topicId: topic.topicId,
        topicCode: topic.topicCode,
        topicName: topic.topicName,
        exams: [],
      }
      row.exams.push({
        examId: exam.id,
        percent: topic.percent,
        correct: topic.correct,
        total: topic.total,
      })
      topicMap.set(topic.topicId, row)
    }
  }

  const examOrder = sorted.map((exam) => exam.id)
  const students = [...studentMap.values()].map((row) => {
    const byExam = new Map(row.exams.map((item) => [item.examId, item]))
    const exams = examOrder.map((id) => byExam.get(id) ?? {
      examId: id,
      status: 'pending' as const,
      correct: null,
      total: null,
      percent: null,
      grade: null,
      level: null,
    })
    const percents = exams.map((item) => item.percent).filter((value): value is number => value !== null)
    const deltaPercent = percents.length >= 2 ? Math.round((percents.at(-1)! - percents[0]!) * 10) / 10 : null
    return { ...row, exams, deltaPercent }
  }).sort((a, b) => a.studentName.localeCompare(b.studentName, 'pt-BR'))

  const topics = [...topicMap.values()].map((row) => {
    const byExam = new Map(row.exams.map((item) => [item.examId, item]))
    return {
      ...row,
      exams: examOrder.map((id) => byExam.get(id) ?? { examId: id, percent: null, correct: 0, total: 0 }),
    }
  }).sort((a, b) => `${a.topicCode ?? ''} ${a.topicName}`.localeCompare(`${b.topicCode ?? ''} ${b.topicName}`, 'pt-BR', { numeric: true }))

  return { classId, className, exams: snapshots, students, topics }
}

/** Sem `classId`, usa a primeira turma que a pessoa pode ver. */
export async function getExamResultsService(
  schoolId: string,
  examId: string,
  classId?: string,
  viewerTeacherId?: string,
): Promise<ExamResults> {
  const exam = await getExamService(schoolId, examId, viewerTeacherId)
  const examClass = getAccessibleClass(exam, classId ?? exam.classes.find((item) => item.canAccess)?.id ?? '')
  const [roster, { history, previousScores }] = await Promise.all([
    loadRoster(schoolId, examId, [examClass]),
    loadHistory(schoolId, exam, examClass.id),
  ])
  const students = roster.map((student) => ({ ...student, previous: previousScores.get(student.studentId) ?? null }))
  return { classId: examClass.id, history, ...calculateResults(exam.questions, students, exam) }
}

/** Turma do aluno nesta prova e os vizinhos dele na ordem alfabética. */
async function loadStudentContext(schoolId: string, examId: string, studentId: string, viewerTeacherId?: string) {
  const exam = await getExamService(schoolId, examId, viewerTeacherId)
  const roster = await loadRoster(schoolId, examId, exam.classes.filter((item) => item.canAccess))
  const student = roster.find((item) => item.studentId === studentId)
  const classmates = roster.filter((item) => item.classId === student?.classId)
  const position = classmates.findIndex((item) => item.studentId === studentId)
  return {
    context: {
      examId,
      kind: exam.kind,
      subjectId: exam.subjectId,
      subjectName: exam.subjectName,
      classId: student?.classId ?? null,
      className: student?.className ?? null,
    },
    previousStudentId: student ? classmates[position - 1]?.studentId ?? null : null,
    nextStudentId: student ? classmates[position + 1]?.studentId ?? null : null,
  }
}

/** Ficha do aluno na disciplina e no tipo de `examId` ou, sem ele, nos da avaliação mais recente. */
export async function getStudentExamsService(
  schoolId: string,
  studentId: string,
  examId?: string,
  viewerTeacherId?: string,
): Promise<StudentExamHistory> {
  const student = await findStudentRepository(schoolId, studentId)
  if (!student) throw new Error('Student not found')

  let participations = await listStudentExamsRepository(schoolId, studentId)
  if (viewerTeacherId) {
    const assignments = await listTeacherAssignmentsRepository(schoolId, viewerTeacherId)
    participations = participations.filter((item) =>
      assignments.some(({ classId, subjectId }) => classId === item.classId && subjectId === item.subjectId))
    if (participations.length === 0) {
      const classIds = await listStudentClassIdsRepository(schoolId, studentId)
      if (!assignments.some(({ classId }) => classIds.includes(classId))) throw new Error('Student not found')
    }
  }

  const contextExamId = examId ?? participations.at(-1)?.id
  const { context, previousStudentId, nextStudentId } = contextExamId
    ? await loadStudentContext(schoolId, contextExamId, studentId, viewerTeacherId)
    : { context: null, previousStudentId: null, nextStudentId: null }

  const subjects = new Map(participations.map((item) => [item.subjectId, { id: item.subjectId, name: item.subjectName, examId: item.id }]))
  const inSubject = participations.filter((item) => item.subjectId === context?.subjectId)
  const kinds = new Map(inSubject.map((item) => [item.kind, { kind: item.kind, examId: item.id }]))
  const compared = inSubject.filter((item) => item.kind === context?.kind)
  const [questions, answerRows] = await Promise.all([
    listExamQuestionsRepository(schoolId, compared.map((item) => item.id)),
    listAnswersRepository(schoolId, compared.map((item) => item.participationId)),
  ])
  const answers = groupAnswers(answerRows)

  const exams = compared.map(({ participationId, classId: _classId, ...exam }) => {
    const examQuestions = questions.filter((question) => question.examId === exam.id).map(({ examId: _examId, ...question }) => question)
    const examAnswers = answers.get(participationId) ?? []
    return {
      ...exam,
      score: exam.status === 'present' ? calculateScore(examQuestions, examAnswers, exam) : null,
      questions: examQuestions,
      answers: examAnswers,
    }
  })

  return {
    student,
    context,
    previousStudentId,
    nextStudentId,
    subjects: [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    kinds: [...kinds.values()],
    exams,
    // Atividades costumam ter assuntos diferentes entre si, então não há o que comparar.
    comparison: context?.kind === 'activity'
      ? { examIds: [], singleQuestionPerTopic: false, topics: [] }
      : compareTopics(exams.filter((exam) => exam.status === 'present')),
  }
}
