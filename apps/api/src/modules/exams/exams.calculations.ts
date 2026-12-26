import type {
  ExamAnswer,
  ExamLevel,
  ExamQuestion,
  ExamResults,
  ExamScore,
  ExamStudentResult,
  ExamTopicResult,
} from '@education-gestor/types'

export type LevelThresholds = { criticalMin: number; intermediateMin: number; adequateMin: number }

type Key = Pick<ExamQuestion, 'id' | 'correctIndex'>

export function isCorrect(answer: ExamAnswer | undefined, correctIndex: number) {
  return answer?.status === 'answered' && answer.selectedIndex === correctIndex
}

/** Nota de 0 a 10, arredondada para o 0,5 mais próximo. */
export function calculateGrade(correct: number, total: number) {
  return total === 0 ? 0 : Math.round((correct / total) * 20) / 2
}

/** Usa o percentual sem arredondar; a comparação em inteiros evita erro de ponto flutuante no limite da faixa. */
export function calculateLevel(correct: number, total: number, thresholds: LevelThresholds): ExamLevel {
  const reaches = (min: number) => correct * 100 >= min * total
  if (reaches(thresholds.adequateMin)) return 'adequate'
  if (reaches(thresholds.intermediateMin)) return 'intermediate'
  if (reaches(thresholds.criticalMin)) return 'critical'
  return 'very_critical'
}

function toPercent(correct: number, total: number) {
  return total === 0 ? null : Math.round((correct / total) * 1000) / 10
}

function average(values: number[]) {
  return values.length === 0 ? null : Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
}

/** Em branco e anulada contam como erro. */
export function calculateScore(questions: Key[], answers: ExamAnswer[], thresholds: LevelThresholds): ExamScore {
  const byQuestion = new Map(answers.map((answer) => [answer.examQuestionId, answer]))
  const total = questions.length
  const correct = questions.filter((question) => isCorrect(byQuestion.get(question.id), question.correctIndex)).length
  const invalid = questions.filter((question) => byQuestion.get(question.id)?.status === 'invalid').length
  const answered = questions.filter((question) => byQuestion.get(question.id)?.status === 'answered').length
  return {
    correct,
    total,
    blank: total - answered - invalid,
    invalid,
    percent: toPercent(correct, total) ?? 0,
    grade: calculateGrade(correct, total),
    level: calculateLevel(correct, total, thresholds),
  }
}

/** Domínio de cada assunto, do mais fraco para o mais forte. Recebe só as respostas dos alunos presentes. */
export function calculateTopics(
  questions: Pick<ExamQuestion, 'id' | 'correctIndex' | 'topicId' | 'topicCode' | 'topicName'>[],
  presentAnswers: ExamAnswer[][],
): ExamTopicResult[] {
  const topics = new Map<string, ExamTopicResult>()
  const answerMaps = presentAnswers.map((answers) => new Map(answers.map((answer) => [answer.examQuestionId, answer])))

  for (const question of questions) {
    const topic = topics.get(question.topicId) ?? {
      topicId: question.topicId,
      topicCode: question.topicCode,
      topicName: question.topicName,
      questionCount: 0,
      correct: 0,
      total: 0,
      percent: null,
    }
    topic.questionCount += 1
    topic.total += answerMaps.length
    topic.correct += answerMaps.filter((answers) => isCorrect(answers.get(question.id), question.correctIndex)).length
    topics.set(question.topicId, topic)
  }

  return [...topics.values()]
    .map((topic) => ({ ...topic, percent: toPercent(topic.correct, topic.total) }))
    .sort((a, b) => a.correct * b.total - b.correct * a.total || a.topicName.localeCompare(b.topicName, 'pt-BR'))
}

export function calculateResults(
  questions: ExamQuestion[],
  students: Omit<ExamStudentResult, 'score'>[],
  thresholds: LevelThresholds,
): ExamResults {
  const results = students.map((student) => ({
    ...student,
    score: student.status === 'present' ? calculateScore(questions, student.answers, thresholds) : null,
  }))
  const scores = results.flatMap((student) => (student.score ? [student.score] : []))
  const presentAnswers = results.filter((student) => student.score).map((student) => student.answers)
  const levels: Record<ExamLevel, number> = { very_critical: 0, critical: 0, intermediate: 0, adequate: 0 }
  for (const score of scores) levels[score.level] += 1

  return {
    summary: {
      present: scores.length,
      absent: results.filter((student) => student.status === 'absent').length,
      pending: results.filter((student) => student.status === 'pending').length,
      blankAnswers: scores.reduce((sum, score) => sum + score.blank, 0),
      averageGrade: average(scores.map((score) => score.grade)),
      averagePercent: average(scores.map((score) => (score.total === 0 ? 0 : (score.correct / score.total) * 100))),
      levels,
    },
    questions: questions.map((question) => {
      const correct = presentAnswers.filter((answers) =>
        isCorrect(answers.find((answer) => answer.examQuestionId === question.id), question.correctIndex)).length
      return { ...question, correct, percent: toPercent(correct, presentAnswers.length) }
    }),
    topics: calculateTopics(questions, presentAnswers),
    students: results,
  }
}
