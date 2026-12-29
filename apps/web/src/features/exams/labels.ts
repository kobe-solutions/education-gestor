import type { ExamAnswer, ExamKind, ExamLevel, ExamScore, ExamStudentResult, TopicProgressGroup } from '@education-gestor/types'
import { alternativeLetter } from '../questions/labels'

/** Textos de cada tipo, com a concordância certa. Onde os dois aparecem juntos, use "avaliação". */
const KINDS = {
  mock_exam: {
    label: 'Simulado', plural: 'Simulados', create: 'Novo simulado', name: 'simulado',
    the: 'o simulado', of: 'do simulado', to: 'a este simulado', this: 'este simulado', one: 'um simulado', its: 'dele',
    inAll: 'nos simulados', inPrevious: 'No simulado anterior', each: 'simulado a simulado',
  },
  activity: {
    label: 'Atividade', plural: 'Atividades', create: 'Nova atividade', name: 'atividade',
    the: 'a atividade', of: 'da atividade', to: 'a esta atividade', this: 'esta atividade', one: 'uma atividade', its: 'dela',
    inAll: 'nas atividades', inPrevious: 'Na atividade anterior', each: 'atividade a atividade',
  },
} satisfies Record<ExamKind, Record<string, string>>

export const KIND_OPTIONS = (['mock_exam', 'activity'] as const).map((value) => ({ value, ...KINDS[value] }))

export function getKind(kind: ExamKind) {
  return KINDS[kind]
}

const SOFT = {
  danger: 'bg-[var(--level-very-critical-bg)] text-[var(--level-very-critical-fg)]',
  warning: 'bg-[var(--level-critical-bg)] text-[var(--level-critical-fg)]',
  success: 'bg-[var(--level-intermediate-bg)] text-[var(--level-intermediate-fg)]',
  info: 'bg-[var(--level-adequate-bg)] text-[var(--level-adequate-fg)]',
}

interface LevelStyle {
  value: ExamLevel
  label: string
  /** Fundo da barra e do quadrado da legenda */
  bar: string
  ring: string
  /** Fundo claro com o texto da mesma cor */
  soft: string
}

export const LEVELS: LevelStyle[] = [
  { value: 'very_critical', label: 'Muito crítico', bar: 'bg-[var(--level-very-critical)]', ring: 'ring-[var(--level-very-critical)]', soft: SOFT.danger },
  { value: 'critical', label: 'Crítico', bar: 'bg-[var(--level-critical)]', ring: 'ring-[var(--level-critical)]', soft: SOFT.warning },
  { value: 'intermediate', label: 'Intermediário', bar: 'bg-[var(--level-intermediate)]', ring: 'ring-[var(--level-intermediate)]', soft: SOFT.success },
  { value: 'adequate', label: 'Adequado', bar: 'bg-[var(--level-adequate)]', ring: 'ring-[var(--level-adequate)]', soft: SOFT.info },
]

export function getLevel(level: ExamLevel) {
  return LEVELS.find((item) => item.value === level)!
}

export interface LevelLimits { criticalMin: number; intermediateMin: number; adequateMin: number }

export function getLevelRange(level: ExamLevel, { criticalMin, intermediateMin, adequateMin }: LevelLimits) {
  return {
    very_critical: `menos de ${criticalMin}%`,
    critical: `de ${criticalMin}% a menos de ${intermediateMin}%`,
    intermediate: `de ${intermediateMin}% a menos de ${adequateMin}%`,
    adequate: `${adequateMin}% ou mais`,
  }[level]
}

const EMPTY = '–'

export function formatGrade(value: number | null) {
  return value === null ? EMPTY : value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export function formatPercent(value: number | null) {
  return value === null ? EMPTY : `${Math.round(value)}%`
}

export function countOf(amount: number, singular: string, plural: string) {
  return `${amount} ${amount === 1 ? singular : plural}`
}

/** Mesma regra da API: de 0 a 10, no 0,5 mais próximo. Usada só para mostrar a nota enquanto se digita. */
export function calculateGrade(correct: number, total: number) {
  return total === 0 ? 0 : Math.round((correct / total) * 20) / 2
}

export function shortTopic(topic: { topicCode: string | null; topicName: string }) {
  return topic.topicCode ? `${topic.topicCode} · ${topic.topicName}` : topic.topicName
}

export function describeExam(exam: { subjectName: string; classes: { name: string }[] }, questionCount: number, date: string) {
  const classes = exam.classes.map((item) => item.name).join(', ')
  return [exam.subjectName, classes, countOf(questionCount, 'questão', 'questões'), date].filter(Boolean).join(' · ')
}

/** Compara acertos ou, quando as provas têm tamanhos diferentes, o percentual. */
export function describeChange(score: ExamScore, previous: ExamStudentResult['previous']) {
  if (!previous || previous.total === 0) return EMPTY
  const sameSize = previous.total === score.total
  const change = sameSize
    ? score.correct - previous.correct
    : Math.round((score.correct / score.total) * 100) - Math.round((previous.correct / previous.total) * 100)
  if (change === 0) return 'Igual'
  const amount = Math.abs(change)
  return `${change > 0 ? '▲' : '▼'} ${sameSize ? countOf(amount, 'acerto', 'acertos') : countOf(amount, 'ponto', 'pontos')}`
}

export type AnswerOutcome = 'correct' | 'wrong' | 'blank' | 'invalid'

export const OUTCOME_STYLES: Record<AnswerOutcome, string> = {
  correct: SOFT.info,
  wrong: SOFT.danger,
  blank: 'bg-muted text-muted-foreground',
  invalid: SOFT.warning,
}

export function getOutcome(answer: ExamAnswer | undefined, correctIndex: number): AnswerOutcome {
  if (!answer || answer.status === 'blank') return 'blank'
  if (answer.status === 'invalid') return 'invalid'
  return answer.selectedIndex === correctIndex ? 'correct' : 'wrong'
}

export function markedLetter(answer: ExamAnswer | undefined) {
  return answer?.status === 'answered' && answer.selectedIndex !== null ? alternativeLetter(answer.selectedIndex) : null
}

/** "Marcou C, correta D", "Em branco, correta D", "Marcou D, correta" */
export function describeAnswer(answer: ExamAnswer | undefined, correctIndex: number) {
  const outcome = getOutcome(answer, correctIndex)
  if (outcome === 'correct') return `Marcou ${markedLetter(answer)}, correta`
  const given = { wrong: `Marcou ${markedLetter(answer)}`, blank: 'Em branco', invalid: 'Anulada' }[outcome]
  return `${given}, correta ${alternativeLetter(correctIndex)}`
}

export const TOPIC_GROUPS: Record<TopicProgressGroup, { label: string; hint: string; soft: string }> = {
  relearn: { label: 'Precisa retomar', hint: 'Errou nos dois simulados', soft: SOFT.danger },
  regressed: { label: 'Regrediu', hint: 'Acertou e depois errou', soft: SOFT.warning },
  recovered: { label: 'Recuperou', hint: 'Errou e depois acertou', soft: SOFT.success },
  mastered: { label: 'Absorvido', hint: 'Acertou nos dois simulados', soft: SOFT.info },
  not_compared: { label: 'Sem comparação', hint: 'Assunto em só um dos dois simulados', soft: 'bg-muted text-muted-foreground' },
  wrong: { label: 'Errou', hint: 'No único simulado feito', soft: SOFT.danger },
  correct: { label: 'Acertou', hint: 'No único simulado feito', soft: SOFT.info },
}
