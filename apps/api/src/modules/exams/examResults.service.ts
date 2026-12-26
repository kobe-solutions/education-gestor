import type {
  Exam,
  ExamAnswer,
  ExamResults,
  ExamStudentAnswers,
  ExamStudentResult,
  StudentExamHistory,
} from '@education-gestor/types'
import { calculateResults, calculateScore, calculateTopics } from './exams.calculations'
import {
  findStudentRepository,
  listAnswersRepository,
  listEnrolledStudentsRepository,
  listExamParticipationsRepository,
  listExamQuestionsRepository,
  listStudentClassIdsRepository,
  listStudentExamsRepository,
  listTeacherAssignmentsRepository,
  replaceParticipationsRepository,
  withLockedExamRepository,
  type Executor,
} from './exams.repository'
import { getExamService } from './exams.service'
import type { SaveExamAnswersInput } from './exams.schema'

type RosterStudent = Omit<ExamStudentResult, 'score'>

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
  const examClass = getAccessibleClass(exam, classId)

  await withLockedExamRepository(schoolId, examId, async (tx) => {
    const questions = await listExamQuestionsRepository(schoolId, [examId], tx)
    const questionsById = new Map(questions.map((question) => [question.id, question]))
    const roster = await loadRoster(schoolId, examId, [examClass], tx)
    const studentIds = new Set(roster.map((student) => student.studentId))
    if (input.students.some((student) => !studentIds.has(student.studentId))) throw new Error('Student not found')

    const complete = input.students.map((student) => {
      for (const answer of student.answers) {
        const question = questionsById.get(answer.examQuestionId)
        if (!question || (answer.selectedIndex ?? 0) >= question.alternativeCount) throw new Error('Invalid answer')
      }
      const given = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
      return {
        ...student,
        answers: questions.map((question): ExamAnswer =>
          given.get(question.id) ?? { examQuestionId: question.id, status: 'blank', selectedIndex: null }),
      }
    })
    await replaceParticipationsRepository(tx, schoolId, examId, classId, complete)
  })
  return getClassAnswersService(schoolId, examId, classId, viewerTeacherId)
}

export async function getExamResultsService(
  schoolId: string,
  examId: string,
  classId?: string,
  viewerTeacherId?: string,
): Promise<ExamResults> {
  const exam = await getExamService(schoolId, examId, viewerTeacherId)
  const classes = classId ? [getAccessibleClass(exam, classId)] : exam.classes.filter((item) => item.canAccess)
  return calculateResults(exam.questions, await loadRoster(schoolId, examId, classes), exam)
}

export async function getStudentExamsService(
  schoolId: string,
  studentId: string,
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

  const [questions, answerRows] = await Promise.all([
    listExamQuestionsRepository(schoolId, participations.map((item) => item.id)),
    listAnswersRepository(schoolId, participations.map((item) => item.participationId)),
  ])
  const answers = groupAnswers(answerRows)
  const topics = new Map<string, StudentExamHistory['topics'][number]>()

  const exams = participations.map(({ participationId, classId: _classId, ...exam }) => {
    const examQuestions = questions.filter((question) => question.examId === exam.id).map(({ examId: _examId, ...question }) => question)
    const examAnswers = answers.get(participationId) ?? []
    if (exam.status === 'present') {
      for (const result of calculateTopics(examQuestions, [examAnswers])) {
        const { topicId, topicCode, topicName, correct, total, percent } = result
        const topic = topics.get(topicId) ?? { topicId, topicCode, topicName, subjectName: exam.subjectName, points: [] }
        topic.points.push({ examId: exam.id, title: exam.title, date: exam.date, correct, total, percent: percent ?? 0 })
        topics.set(topicId, topic)
      }
    }
    return {
      ...exam,
      score: exam.status === 'present' ? calculateScore(examQuestions, examAnswers, exam) : null,
      questions: examQuestions,
      answers: examAnswers,
    }
  })

  return {
    student,
    exams: exams.reverse(),
    topics: [...topics.values()].sort((a, b) =>
      a.subjectName.localeCompare(b.subjectName, 'pt-BR') || a.topicName.localeCompare(b.topicName, 'pt-BR')),
  }
}
