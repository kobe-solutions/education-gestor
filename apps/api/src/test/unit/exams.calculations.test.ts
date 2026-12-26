import { describe, expect, it } from 'vitest'
import type { ExamAnswer, ExamQuestion } from '@education-gestor/types'
import {
  calculateGrade,
  calculateLevel,
  calculateResults,
  calculateScore,
  calculateTopics,
} from '../../modules/exams/exams.calculations'

const thresholds = { criticalMin: 25, intermediateMin: 50, adequateMin: 75 }

function makeQuestion(number: number, overrides: Partial<ExamQuestion> = {}): ExamQuestion {
  return {
    id: `q${number}`, number, topicId: 't1', topicCode: 'D01', topicName: 'Inferência', alternativeCount: 4,
    correctIndex: 0, questionId: null, statement: null, alternatives: null, explanation: null, ...overrides,
  }
}

function answer(number: number, selectedIndex: number): ExamAnswer {
  return { examQuestionId: `q${number}`, status: 'answered', selectedIndex }
}

const blank = (number: number): ExamAnswer => ({ examQuestionId: `q${number}`, status: 'blank', selectedIndex: null })
const invalid = (number: number): ExamAnswer => ({ examQuestionId: `q${number}`, status: 'invalid', selectedIndex: null })

function makeStudent(id: string, status: 'present' | 'absent' | 'pending', answers: ExamAnswer[] = []) {
  return { studentId: id, studentName: id, classId: 'c1', className: '5º A', status, answers }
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
      present: 2, absent: 1, pending: 1, blankAnswers: 1, averageGrade: 5, averagePercent: 50,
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

  it('não inventa médias sem alunos presentes', () => {
    const { summary, topics } = calculateResults(questions, [makeStudent('c', 'absent')], thresholds)
    expect(summary).toMatchObject({ averageGrade: null, averagePercent: null })
    expect(topics[0].percent).toBeNull()
  })
})
