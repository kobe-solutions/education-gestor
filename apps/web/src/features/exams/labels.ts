import type { ExamAnswer, ExamLevel } from '@education-gestor/types'
import { alternativeLetter } from '../questions/labels'

export const LEVELS: { value: ExamLevel; label: string; variant: 'danger' | 'warning' | 'info' | 'success' }[] = [
  { value: 'very_critical', label: 'Muito crítico', variant: 'danger' },
  { value: 'critical', label: 'Crítico', variant: 'warning' },
  { value: 'intermediate', label: 'Intermediário', variant: 'info' },
  { value: 'adequate', label: 'Adequado', variant: 'success' },
]

export function getLevel(level: ExamLevel) {
  return LEVELS.find((item) => item.value === level)!
}

export function formatNumber(value: number | null, digits = 1) {
  return value === null ? '—' : value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatPercent(value: number | null) {
  return value === null ? '—' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}

export function shortTopic(topic: { topicCode: string | null; topicName: string }) {
  return topic.topicCode ? `${topic.topicCode} · ${topic.topicName}` : topic.topicName
}

export type AnswerOutcome = 'correct' | 'wrong' | 'blank' | 'invalid'

export function getOutcome(answer: ExamAnswer | undefined, correctIndex: number): AnswerOutcome {
  if (!answer || answer.status === 'blank') return 'blank'
  if (answer.status === 'invalid') return 'invalid'
  return answer.selectedIndex === correctIndex ? 'correct' : 'wrong'
}

export const OUTCOME_LABELS: Record<AnswerOutcome, string> = {
  correct: 'Acerto',
  wrong: 'Erro',
  blank: 'Em branco',
  invalid: 'Anulada',
}

export function markedLetter(answer: ExamAnswer | undefined) {
  return answer?.status === 'answered' && answer.selectedIndex !== null ? alternativeLetter(answer.selectedIndex) : null
}
