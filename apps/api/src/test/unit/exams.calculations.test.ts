import { describe, expect, it } from 'vitest'
import type { ExamAnswer, ExamQuestion } from '@education-gestor/types'
import {
  calculateDifficulties,
  calculateGrade,
  calculateLevel,
  calculateResults,
  calculateScore,
  calculateTopics,
  compareTopics,
} from '../../modules/exams/exams.calculations'

const thresholds = { criticalMin: 25, intermediateMin: 50, adequateMin: 75 }

function makeQuestion(number: number, overrides: Partial<ExamQuestion> = {}): ExamQuestion {
  return {
    id: `q${number}`, number, topicId: 't1', topicCode: 'D01', topicName: 'Inferência', alternativeCount: 4,
    correctIndex: 0, questionId: null, statement: null, statementImages: [], alternatives: null, alternativeImages: [], explanation: null, difficulty: null, ...overrides,
  }
}

function answer(number: number, selectedIndex: number): ExamAnswer {
  return { examQuestionId: `q${number}`, status: 'answered', selectedIndex }
}

const blank = (number: number): ExamAnswer => ({ examQuestionId: `q${number}`, status: 'blank', selectedIndex: null })
const invalid = (number: number): ExamAnswer => ({ examQuestionId: `q${number}`, status: 'invalid', selectedIndex: null })

function makeStudent(id: string, status: 'present' | 'absent' | 'pending', answers: ExamAnswer[] = []) {
  return { studentId: id, studentName: id, classId: 'c1', className: '5º A', status, answers, previous: null }
}

describe('nota e nível em 26 questões', () => {
  it.each([
    [0, 0, 'very_critical'],
    [6, 2.5, 'very_critical'],
    [7, 2.5, 'critical'],
    [12, 4.5, 'critical'],
    [13, 5, 'intermediate'],
    [19, 7.5, 'intermediate'],
    [20, 7.5, 'adequate'],
    [26, 10, 'adequate'],
  ] as const)('%i acertos: nota %d, nível %s', (correct, grade, level) => {
    expect(calculateGrade(correct, 26)).toBe(grade)
    expect(calculateLevel(correct, 26, thresholds)).toBe(level)
  })
})

describe('calculateScore', () => {
  it('conta em branco, anulada e resposta ausente como erro', () => {
    const questions = [1, 2, 3, 4, 5].map((number) => makeQuestion(number))
    const score = calculateScore(questions, [answer(1, 0), answer(2, 1), blank(3), invalid(4)], thresholds)
    expect(score).toMatchObject({ correct: 1, total: 5, blank: 2, invalid: 1, percent: 20, grade: 2, level: 'very_critical' })
  })
})

describe('calculateTopics', () => {
  it('divide pelos alunos presentes e ordena do mais fraco para o mais forte', () => {
    const questions = [
      makeQuestion(1),
      makeQuestion(2),
      makeQuestion(3, { topicId: 't2', topicCode: 'D02', topicName: 'Frações' }),
    ]
    const topics = calculateTopics(questions, [
      [answer(1, 0), answer(2, 0), answer(3, 1)],
      [answer(1, 0), blank(2), answer(3, 0)],
    ])
    expect(topics.map(({ topicId, correct, total, percent }) => ({ topicId, correct, total, percent }))).toEqual([
      { topicId: 't2', correct: 1, total: 2, percent: 50 },
      { topicId: 't1', correct: 3, total: 4, percent: 75 },
    ])
  })
})

describe('calculateDifficulties', () => {
  it('divide pelos presentes e devolve só as dificuldades que existem', () => {
    const questions = [
      makeQuestion(1, { difficulty: 'easy' }),
      makeQuestion(2, { difficulty: 'easy' }),
      makeQuestion(3, { difficulty: 'hard' }),
    ]
    const difficulties = calculateDifficulties(questions, [
      [answer(1, 0), answer(2, 0), answer(3, 1)],
      [answer(1, 0), blank(2), invalid(3)],
    ])
    expect(difficulties).toEqual([
      { difficulty: 'easy', questionCount: 2, correct: 3, total: 4, percent: 75 },
      { difficulty: 'hard', questionCount: 1, correct: 0, total: 2, percent: 0 },
    ])
  })

  it('não inventa percentual sem alunos presentes', () => {
    expect(calculateDifficulties([makeQuestion(1, { difficulty: 'medium' })], [])).toEqual([
      { difficulty: 'medium', questionCount: 1, correct: 0, total: 0, percent: null },
    ])
  })

  it('deixa as questões sem dificuldade por último', () => {
    const questions = [
      makeQuestion(1, { difficulty: null }),
      makeQuestion(2, { difficulty: 'hard' }),
      makeQuestion(3, { difficulty: 'easy' }),
    ]
    expect(calculateDifficulties(questions, [[answer(1, 0), answer(2, 0), answer(3, 0)]]).map((item) => item.difficulty))
      .toEqual(['easy', 'hard', null])
  })
})

describe('calculateResults', () => {
  const questions = [makeQuestion(1), makeQuestion(2)]
  const students = [
    makeStudent('a', 'present', [answer(1, 0), answer(2, 0)]),
    makeStudent('b', 'present', [answer(1, 1), blank(2)]),
    makeStudent('c', 'absent'),
    makeStudent('d', 'pending'),
  ]

  it('deixa ausentes e alunos sem lançamento fora das médias', () => {
    const { summary, students: results } = calculateResults(questions, students, thresholds)
    expect(summary).toEqual({
      present: 2, absent: 1, pending: 1, belowHalf: 1, blankAnswers: 1, averageGrade: 5, averagePercent: 50,
      levels: { very_critical: 1, critical: 0, intermediate: 0, adequate: 1 },
    })
    expect(results.map((student) => student.score?.correct ?? null)).toEqual([2, 0, null, null])
  })

  it('recalcula tudo quando o gabarito muda', () => {
    const corrected = [makeQuestion(1, { correctIndex: 1 }), makeQuestion(2)]
    const { summary, questions: byQuestion } = calculateResults(corrected, students, thresholds)
    expect(summary).toMatchObject({ averageGrade: 5, levels: { intermediate: 2, adequate: 0, very_critical: 0 } })
    expect(byQuestion.map((question) => question.percent)).toEqual([50, 50])
  })

  it('conta quantos marcaram cada alternativa, em branco e anulada', () => {
    const { questions: byQuestion } = calculateResults([makeQuestion(1)], [
      makeStudent('a', 'present', [answer(1, 0)]),
      makeStudent('b', 'present', [answer(1, 2)]),
      makeStudent('c', 'present', [answer(1, 2)]),
      makeStudent('d', 'present', [invalid(1)]),
      makeStudent('e', 'present'),
      makeStudent('f', 'absent'),
    ], thresholds)
    expect(byQuestion[0]).toMatchObject({ optionCounts: [1, 0, 2, 0], invalid: 1, blank: 1, correct: 1, percent: 20 })
  })

  it('não inventa médias sem alunos presentes', () => {
    const { summary, topics } = calculateResults(questions, [makeStudent('c', 'absent')], thresholds)
    expect(summary).toMatchObject({ averageGrade: null, averagePercent: null })
    expect(topics[0].percent).toBeNull()
  })
})

describe('compareTopics', () => {
  /** Uma questão por assunto; `hits` diz se o aluno acertou cada uma. */
  function makeExam(id: string, hits: Record<string, boolean>) {
    const topics = Object.entries(hits)
    return {
      id,
      questions: topics.map(([topic], index) => makeQuestion(index + 1, { topicId: topic, topicCode: topic, topicName: topic })),
      answers: topics.map(([, hit], index) => answer(index + 1, hit ? 0 : 1)),
    }
  }
  const groupsOf = (exams: ReturnType<typeof makeExam>[]) =>
    Object.fromEntries(compareTopics(exams).topics.map(({ topicId, group }) => [topicId, group]))

  it('separa os quatro grupos pelas duas últimas provas feitas', () => {
    const exams = [
      makeExam('old', { A: true, B: false, C: true, D: false }),
      makeExam('e1', { A: false, B: true, C: false, D: true, E: true }),
      makeExam('e2', { A: false, B: false, C: true, D: true, F: false }),
    ]
    expect(groupsOf(exams)).toEqual({
      A: 'relearn', B: 'regressed', C: 'recovered', D: 'mastered', E: 'not_compared', F: 'not_compared',
    })
    expect(compareTopics(exams)).toMatchObject({ examIds: ['e1', 'e2'], singleQuestionPerTopic: true })
  })

  it('com uma só prova, separa apenas acertos e erros', () => {
    expect(groupsOf([makeExam('e1', { A: false, B: true })])).toEqual({ A: 'wrong', B: 'correct' })
    expect(compareTopics([])).toEqual({ examIds: [], singleQuestionPerTopic: true, topics: [] })
  })

  it('exige mais da metade quando o assunto tem várias questões', () => {
    const questions = [makeQuestion(1), makeQuestion(2)]
    const half = { id: 'half', questions, answers: [answer(1, 0), answer(2, 1)] }
    const full = { id: 'full', questions, answers: [answer(1, 0), answer(2, 0)] }
    expect(compareTopics([half, full])).toMatchObject({ singleQuestionPerTopic: false, topics: [{ group: 'recovered' }] })
  })
})
