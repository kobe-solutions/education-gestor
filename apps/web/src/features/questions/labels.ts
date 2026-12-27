import type { QuestionDifficulty } from '@education-gestor/types'

export const DIFFICULTIES: { value: QuestionDifficulty | null; label: string }[] = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Média' },
  { value: 'hard', label: 'Difícil' },
  { value: null, label: 'Não informada' },
]

export function difficultyLabel(difficulty: QuestionDifficulty | null) {
  return DIFFICULTIES.find((item) => item.value === difficulty)?.label ?? 'Não informada'
}

export function alternativeLetter(index: number) {
  return String.fromCharCode(65 + index)
}

export function describeQuestionCounts(counts: Record<'easy' | 'medium' | 'hard' | 'unset', number>) {
  const total = counts.easy + counts.medium + counts.hard + counts.unset
  if (total === 0) return 'Nenhuma questão ainda'
  const parts = [
    counts.easy > 0 && `${counts.easy} ${counts.easy === 1 ? 'fácil' : 'fáceis'}`,
    counts.medium > 0 && `${counts.medium} ${counts.medium === 1 ? 'média' : 'médias'}`,
    counts.hard > 0 && `${counts.hard} ${counts.hard === 1 ? 'difícil' : 'difíceis'}`,
    counts.unset > 0 && `${counts.unset} não ${counts.unset === 1 ? 'informada' : 'informadas'}`,
  ].filter(Boolean)
  return `${total} ${total === 1 ? 'questão' : 'questões'}: ${parts.join(' · ')}`
}

export function topicLabel(topic: { code: string | null; name: string; serieName: string | null }) {
  const name = topic.code ? `${topic.code} · ${topic.name}` : topic.name
  return topic.serieName ? `${name} (${topic.serieName})` : name
}
