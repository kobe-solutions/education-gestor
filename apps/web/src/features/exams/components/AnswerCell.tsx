import type { ExamAnswer } from '@education-gestor/types'
import { cn } from '../../../lib/utils'
import { getOutcome, markedLetter, OUTCOME_STYLES, type AnswerOutcome } from '../labels'

const SYMBOLS: Record<AnswerOutcome, string | null> = { correct: '✓', wrong: null, blank: '–', invalid: 'X' }
const CELL = 'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-sm font-semibold'

interface AnswerCellProps {
  answer: ExamAnswer | undefined
  correctIndex: number
  /** Texto completo para leitores de tela e para a dica do mouse */
  label: string
}

/** O erro mostra a letra marcada, para não depender só da cor. */
export function AnswerCell({ answer, correctIndex, label }: AnswerCellProps) {
  const outcome = getOutcome(answer, correctIndex)
  return (
    <span role="img" aria-label={label} title={label} className={cn(CELL, OUTCOME_STYLES[outcome])}>
      {SYMBOLS[outcome] ?? markedLetter(answer)}
    </span>
  )
}

export function AnswerLegend() {
  const items: [AnswerOutcome, string][] = [
    ['correct', 'Acertou'],
    ['wrong', 'Errou, com a letra marcada'],
    ['blank', 'Em branco'],
    ['invalid', 'Anulada'],
  ]
  return (
    <ul aria-label="Legenda das respostas" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
      {items.map(([outcome, label]) => (
        <li key={outcome} className="flex items-center gap-2">
          <span aria-hidden className={cn(CELL, OUTCOME_STYLES[outcome])}>{SYMBOLS[outcome] ?? 'B'}</span>{label}
        </li>
      ))}
    </ul>
  )
}
