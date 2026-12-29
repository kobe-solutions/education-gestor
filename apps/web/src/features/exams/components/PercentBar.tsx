import { cn } from '../../../lib/utils'

export function PercentBar({ percent, className = 'bg-primary' }: { percent: number | null; className?: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn('h-full rounded-full', className)} style={{ width: `${percent ?? 0}%` }} />
    </div>
  )
}
