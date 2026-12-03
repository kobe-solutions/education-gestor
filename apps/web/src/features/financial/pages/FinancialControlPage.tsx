import { useMemo, useState } from 'react'
import { TrendingUp, CheckCircle2, Clock } from 'lucide-react'
import { useDashboard } from '../../dashboard/hooks/useDashboard'
import { useFinancialBlocked } from '../../../lib/useFinancialBlocked'
import { DashMetric } from '../../dashboard/components/DashMetric'
import { SectionHeader } from '../../dashboard/components/SectionHeader'
import { UpcomingTuitionsTable } from '../components/UpcomingTuitionsTable'
import { fmtBRL } from '../../../lib/format'
import { Skeleton } from '../../../components/ui/skeleton'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Button } from '../../../components/ui/button'

export function FinancialControlPage() {
  const { data, isLoading } = useDashboard()
  const { blocked: financialBlocked } = useFinancialBlocked()
  const isHidden = financialBlocked
  const [dueFrom, setDueFrom] = useState('')
  const [dueTo, setDueTo] = useState('')

  const upcomingList = data && 'upcomingTuitions' in data ? data.upcomingTuitions : []
  const filteredUpcoming = useMemo(() => {
    return upcomingList.filter((t) => {
      const date = (t.dueDate ?? '').slice(0, 10)
      if (dueFrom && date < dueFrom) return false
      if (dueTo && date > dueTo) return false
      return true
    })
  }, [upcomingList, dueFrom, dueTo])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-48 rounded-md" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-4 space-y-3"
              style={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }}
            >
              <Skeleton className="h-9 w-9 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-sm" />
              <Skeleton className="h-3 w-24 rounded-sm" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!data || !('upcomingTuitions' in data)) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
        Não foi possível carregar o controle financeiro. Tente novamente em instantes.
      </div>
    )
  }

  const tuitions = data.tuitions

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground">
          Controle Financeiro
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acompanhamento de mensalidades — {new Date().getFullYear()}
        </p>
      </div>

      {!isHidden && (
        <section className="space-y-4">
          <SectionHeader title="Resumo" subtitle="Visão geral das mensalidades" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <DashMetric
              icon={TrendingUp}
              value={fmtBRL(tuitions.total.total)}
              label="Total"
              sub={`${tuitions.total.count} mensalidades`}
              tone="indigo"
              to="/financial"
            />
            <DashMetric
              icon={CheckCircle2}
              value={fmtBRL(tuitions.paid.total)}
              label="Pagas"
              sub={`${tuitions.paid.count} mensalidades`}
              tone="emerald"
              to="/financial?status=paid"
            />
            <DashMetric
              icon={Clock}
              value={fmtBRL(tuitions.pending.total)}
              label="Pendentes"
              sub={`${tuitions.pending.count} mensalidades`}
              tone="amber"
              to="/financial?status=pending"
            />
          </div>
        </section>
      )}

      {!isHidden && (
        <section className="space-y-4">
          <SectionHeader
            title="Mensalidades vencendo nos próximos 7 dias"
            subtitle="Acompanhe alunos com vencimento próximo"
            action={
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label htmlFor="due-from" className="text-[11px] text-muted-foreground">Vencimento de</Label>
                  <Input
                    id="due-from"
                    type="date"
                    value={dueFrom}
                    onChange={(e) => setDueFrom(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="due-to" className="text-[11px] text-muted-foreground">até</Label>
                  <Input
                    id="due-to"
                    type="date"
                    value={dueTo}
                    onChange={(e) => setDueTo(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
                {(dueFrom || dueTo) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => { setDueFrom(''); setDueTo('') }}
                  >
                    Limpar
                  </Button>
                )}
              </div>
            }
          />
          <UpcomingTuitionsTable upcomingTuitions={filteredUpcoming} />
        </section>
      )}
    </div>
  )
}
