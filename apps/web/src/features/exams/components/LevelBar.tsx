import type { ExamLevel } from '@education-gestor/types'
import { cn } from '../../../lib/utils'
import { countOf, getLevelRange, LEVELS, type LevelLimits } from '../labels'

/** Barra dividida nos quatro níveis; nível sem alunos não aparece. */
export function LevelBar({ levels }: { levels: Record<ExamLevel, number> }) {
  const parts = LEVELS.filter((level) => levels[level.value] > 0)
  return (
    <div
      role="img"
      aria-label={parts.map((level) => `${level.label}: ${countOf(levels[level.value], 'aluno', 'alunos')}`).join(', ')}
      className="flex h-[30px] w-full gap-0.5"
    >
      {parts.map((level) => (
        <span
          key={level.value}
          title={`${level.label}: ${countOf(levels[level.value], 'aluno', 'alunos')}`}
          style={{ flexGrow: levels[level.value] }}
          className={cn('flex min-w-6 basis-0 items-center justify-center rounded-sm text-sm font-semibold text-white', level.bar)}
        >
          {levels[level.value]}
        </span>
      ))}
    </div>
  )
}

export function LevelLegend({ limits }: { limits?: LevelLimits }) {
  return (
    <ul aria-label="Níveis" className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {LEVELS.map((level) => (
        <li key={level.value} className="flex items-center gap-2">
          <span aria-hidden className={cn('size-3 rounded-[3px]', level.bar)} />
          <span>{level.label}{limits && <span className="text-muted-foreground"> · {getLevelRange(level.value, limits)}</span>}</span>
        </li>
      ))}
    </ul>
  )
}
