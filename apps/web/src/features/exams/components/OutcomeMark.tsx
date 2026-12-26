import { Check } from 'lucide-react'
import type { ExamAnswer } from '@education-gestor/types'
import { cn } from '../../../lib/utils'
import { getOutcome, markedLetter, OUTCOME_LABELS, type AnswerOutcome } from '../labels'

const STYLES: Record<AnswerOutcome, string> = {
  correct: 'bg-[var(--badge-success-bg)] text-[var(--badge-success-fg)]',
  wrong: 'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-fg)]',
  blank: 'bg-muted text-muted-foreground',
  invalid: 'bg-[var(--badge-warning-bg)] text-[var(--badge-warning-fg)]',
}

function OutcomeSymbol({ outcome, letter }: { outcome: AnswerOutcome; letter: string | null }) {
  if (outcome === 'correct') return <Check className="size-4" aria-hidden />
  return <span aria-hidden>{outcome === 'wrong' ? letter : outcome === 'invalid' ? 'X' : '–'}</span>
}

/** Acerto mostra um check; erro mostra a letra marcada, para não depender só da cor. */
export function OutcomeMark({ answer, correctIndex }: { answer: ExamAnswer | undefined; correctIndex: number }) {
  const outcome = getOutcome(answer, correctIndex)
  const letter = markedLetter(answer)
  const label = outcome === 'wrong' ? `Erro, marcou ${letter}` : OUTCOME_LABELS[outcome]
  return (
    <span title={label} className={cn('relative inline-flex size-7 items-center justify-center rounded-md text-xs font-semibold', STYLES[outcome])}>
      <OutcomeSymbol outcome={outcome} letter={letter} />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function OutcomeLegend() {
  const items: { outcome: AnswerOutcome; label: string }[] = [
    { outcome: 'correct', label: 'Acerto' },
    { outcome: 'wrong', label: 'Erro, com a letra marcada' },
    { outcome: 'blank', label: 'Em branco (conta como erro)' },
    { outcome: 'invalid', label: 'Anulada (conta como erro)' },
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
      {items.map(({ outcome, label }) => (
        <li key={outcome} className="flex items-center gap-1.5">
          <span className={cn('inline-flex size-6 items-center justify-center rounded-md text-xs font-semibold', STYLES[outcome])}><OutcomeSymbol outcome={outcome} letter="B" /></span>
          {label}
        </li>
      ))}
    </ul>
  )
}
