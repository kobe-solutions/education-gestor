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

export function topicLabel(topic: { code: string | null; name: string; serieName: string | null }) {
  const name = topic.code ? `${topic.code} · ${topic.name}` : topic.name
  return topic.serieName ? `${name} (${topic.serieName})` : name
}
