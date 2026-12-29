import type {
  ExamAnswer,
  ExamDifficultyResult,
  ExamLevel,
  ExamLevelSummary,
  ExamQuestion,
  ExamResults,
  ExamScore,
  ExamStudentResult,
  ExamTopicResult,
  QuestionDifficulty,
  StudentTopicComparison,
  TopicProgressGroup,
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

/** Alunos por nível e percentual médio; cada aluno presente tem o mesmo peso. */
export function summarizeLevels(correctCounts: number[], total: number, thresholds: LevelThresholds): ExamLevelSummary {
  const levels: Record<ExamLevel, number> = { very_critical: 0, critical: 0, intermediate: 0, adequate: 0 }
  for (const correct of correctCounts) levels[calculateLevel(correct, total, thresholds)] += 1
  return {
    present: correctCounts.length,
    levels,
    percent: average(correctCounts.map((correct) => (total === 0 ? 0 : (correct / total) * 100))),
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

const DIFFICULTY_ORDER: (QuestionDifficulty | null)[] = ['easy', 'medium', 'hard', null]

/** Acerto por dificuldade, na ordem Fácil, Média, Difícil e Não informada. Só devolve as que existem na avaliação. */
export function calculateDifficulties(
  questions: Pick<ExamQuestion, 'id' | 'correctIndex' | 'difficulty'>[],
  presentAnswers: ExamAnswer[][],
): ExamDifficultyResult[] {
  const groups = new Map<QuestionDifficulty | null, ExamDifficultyResult>()
  const answerMaps = presentAnswers.map((answers) => new Map(answers.map((answer) => [answer.examQuestionId, answer])))

  for (const question of questions) {
    const group = groups.get(question.difficulty) ?? {
      difficulty: question.difficulty,
      questionCount: 0,
      correct: 0,
      total: 0,
      percent: null,
    }
    group.questionCount += 1
    group.total += answerMaps.length
    group.correct += answerMaps.filter((answers) => isCorrect(answers.get(question.id), question.correctIndex)).length
    groups.set(question.difficulty, group)
  }

  return DIFFICULTY_ORDER.flatMap((difficulty) => {
    const group = groups.get(difficulty)
    return group ? [{ ...group, percent: toPercent(group.correct, group.total) }] : []
  })
}

/** Quantos alunos marcaram cada alternativa. Questão sem registro conta como em branco. */
export function countAnswers(question: Pick<ExamQuestion, 'id' | 'alternativeCount'>, presentAnswers: ExamAnswer[][]) {
  const optionCounts = Array.from({ length: question.alternativeCount }, () => 0)
  let blank = 0
  let invalid = 0
  for (const answers of presentAnswers) {
    const answer = answers.find((item) => item.examQuestionId === question.id)
    if (answer?.status === 'answered' && answer.selectedIndex !== null) optionCounts[answer.selectedIndex] += 1
    else if (answer?.status === 'invalid') invalid += 1
    else blank += 1
  }
  return { optionCounts, blank, invalid }
}

type TakenExam = {
  id: string
  questions: Pick<ExamQuestion, 'id' | 'correctIndex' | 'topicId' | 'topicCode' | 'topicName'>[]
  answers: ExamAnswer[]
}

/**
 * Compara os assuntos das duas últimas provas que o aluno fez (`exams` vem da mais antiga para a mais recente).
 * Com mais de uma questão do assunto, vale como acerto quando ele acerta mais da metade.
 */
export function compareTopics(exams: TakenExam[]): StudentTopicComparison {
  const compared = exams.slice(-2)
  const results = compared.map((exam) => new Map(calculateTopics(exam.questions, [exam.answers]).map((topic) => [topic.topicId, topic])))
  const topics = new Map(results.flatMap((result) => [...result]))

  function getGroup(topicId: string): TopicProgressGroup {
    const [first, last] = results.map((result) => {
      const topic = result.get(topicId)
      return topic && topic.correct * 2 > topic.total
    })
    if (results.length === 1) return first ? 'correct' : 'wrong'
    if (first === undefined || last === undefined) return 'not_compared'
    if (last) return first ? 'mastered' : 'recovered'
    return first ? 'regressed' : 'relearn'
  }

  return {
    examIds: compared.map((exam) => exam.id),
    singleQuestionPerTopic: results.every((result) => [...result.values()].every((topic) => topic.questionCount === 1)),
    topics: [...topics.values()]
      .map(({ topicId, topicCode, topicName }) => ({ topicId, topicCode, topicName, group: getGroup(topicId) }))
      .sort((a, b) => `${a.topicCode ?? ''} ${a.topicName}`.localeCompare(`${b.topicCode ?? ''} ${b.topicName}`, 'pt-BR', { numeric: true })),
  }
}

export function calculateResults(
  questions: ExamQuestion[],
  students: Omit<ExamStudentResult, 'score'>[],
  thresholds: LevelThresholds,
): Omit<ExamResults, 'classId' | 'history'> {
  const results = students.map((student) => ({
    ...student,
    score: student.status === 'present' ? calculateScore(questions, student.answers, thresholds) : null,
  }))
  const scores = results.flatMap((student) => (student.score ? [student.score] : []))
  const presentAnswers = results.filter((student) => student.score).map((student) => student.answers)
  const { present, levels, percent } = summarizeLevels(scores.map((score) => score.correct), questions.length, thresholds)

  return {
    summary: {
      present,
      absent: results.filter((student) => student.status === 'absent').length,
      pending: results.filter((student) => student.status === 'pending').length,
      belowHalf: scores.filter((score) => score.correct * 2 < score.total).length,
      blankAnswers: scores.reduce((sum, score) => sum + score.blank, 0),
      averageGrade: average(scores.map((score) => score.grade)),
      averagePercent: percent,
      levels,
    },
    questions: questions.map((question) => {
      const counts = countAnswers(question, presentAnswers)
      const correct = counts.optionCounts[question.correctIndex]
      return { ...question, ...counts, correct, percent: toPercent(correct, presentAnswers.length) }
    }),
    topics: calculateTopics(questions, presentAnswers),
    difficulties: calculateDifficulties(questions, presentAnswers),
    students: results,
  }
}
