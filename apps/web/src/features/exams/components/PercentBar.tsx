import { formatPercent } from '../labels'

export function PercentBar({ percent }: { percent: number | null }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent ?? 0}%` }} />
      </div>
      <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums">{formatPercent(percent)}</span>
    </div>
  )
}
