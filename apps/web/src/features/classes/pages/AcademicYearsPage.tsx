import { useState } from 'react'
import { ChevronDown, ChevronRight, Plus, Pencil, Trash2, RefreshCw, RotateCcw } from 'lucide-react'
import {
  useAcademicYears,
  useActiveAcademicYear,
  useActivateAcademicYear,
  useDeleteAcademicYear,
  useUpdateAcademicYearStatus,
  type ActivateAcademicYearResult,
} from '../hooks/useAcademicYears'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { PageHead } from '../../../components/PageHead'
import { Surface } from '../../../components/Surface'
import { Button } from '../../../components/ui/button'
import { Checkbox } from '../../../components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { StatusBadge } from '../../../components/StatusBadge'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { PageSkeleton } from '../../../components/skeletons'
import { YearDialog } from '../components/YearDialog'
import { PeriodsSection } from '../components/PeriodsSection'
import type { AcademicYear } from '@education-gestor/types'

function fmtDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')
}

const YEAR_STATUS_DESCRIPTIONS: Record<string, string> = {
  planning: 'Em preparação: configure períodos e turmas antes de ativar.',
  active: 'Em andamento: ano letivo principal em uso pela escola.',
  closed: 'Encerrado: histórico concluído, sem novas alterações.',
}

const PROMOTION_REASON_LABELS: Record<string, string> = {
  multiple_source_classes: 'Mais de uma turma no ano anterior',
  student_not_active: 'Matrícula do aluno não está ativa',
  class_curriculum_not_configured: 'Disciplinas da turma não configuradas',
  incomplete_period_grades: 'Faltam notas em um ou mais períodos',
  attendance_below_minimum: 'Frequência abaixo do mínimo da escola',
  attendance_not_recorded: 'Frequência não registrada',
  one_or_more_subjects_below_passing_grade: 'Média abaixo do mínimo em uma ou mais disciplinas',
  source_series_missing: 'Série de origem não configurada',
  ambiguous_series_progression: 'Progressão de séries ambígua',
  no_capacity_in_next_series: 'Não há vaga na série seguinte e no mesmo turno',
}

export function AcademicYearsPage() {
  const [promotionReport, setPromotionReport] = useState<ActivateAcademicYearResult['promotion'] | null>(null)
  const { data: years, isLoading } = useAcademicYears()
  const { data: activeYear } = useActiveAcademicYear()
  const deleteMutation = useDeleteAcademicYear()
  const statusMutation = useUpdateAcademicYearStatus()
  const activateMutation = useActivateAcademicYear()

  const deleteYearApiMutation = useApiMutation({
    mutationFn: (id: string) => deleteMutation.mutateAsync(id),
    successMessage: 'Ano letivo removido',
    onSuccess: () => setDeleteTarget(null),
    onError: () => setDeleteTarget(null),
  })

  const statusApiMutation = useApiMutation({
    mutationFn: (vars: { id: string; status: 'active' | 'planning' | 'closed' }) => statusMutation.mutateAsync(vars),
    successMessage: 'Status do ano letivo atualizado',
    onSuccess: () => setStatusTarget(null),
    onError: () => setStatusTarget(null),
  })

  const activateApiMutation = useApiMutation({
    mutationFn: (vars: { id: string; closeActiveYear: boolean; copyClasses?: boolean; activeYearId?: string }) =>
      activateMutation.mutateAsync({
        id: vars.id,
        data: {
          closeActiveYear: vars.closeActiveYear,
          ...(vars.copyClasses && vars.activeYearId ? { copyClassesFromYearId: vars.activeYearId } : {}),
        },
      }),
    successMessage: (data) => {
      const { copiedClasses, promotion } = data.data
      const parts = ['Ano letivo ativado']
      if (copiedClasses > 0) parts.push(`${copiedClasses} turma(s) copiada(s)`)
      if (promotion.promoted > 0 || promotion.held > 0 || promotion.terminalSeries > 0 || promotion.alreadyPlaced > 0 || promotion.blockedReason) {
        parts.push(`${promotion.promoted} promovidos, ${promotion.held} para revisão, ${promotion.terminalSeries} concluintes, ${promotion.alreadyPlaced} já alocados`)
      }
      if (promotion.blockedReason) {
        const blockedReasons: Record<string, string> = {
          source_year_has_no_academic_periods: 'o ano anterior não tem períodos letivos',
          source_year_has_no_classes: 'o ano anterior não tem turmas',
          school_promotion_rules_unavailable: 'as regras da escola não estão disponíveis',
        }
        parts.push(`promoção automática bloqueada: ${blockedReasons[promotion.blockedReason] ?? 'configuração incompleta'}`)
      }
      return parts.join(' · ')
    },
    onSuccess: (data) => {
      setActivateTarget(null)
      setCopyClasses(true)
      setPromotionReport(data.data.promotion)
    },
    onError: () => {
      setActivateTarget(null)
      setCopyClasses(true)
    },
  })

  const [userToggled, setUserToggled] = useState<Record<string, boolean>>({})
  const [yearDialog, setYearDialog] = useState(false)
  const [editingYear, setEditingYear] = useState<AcademicYear | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [statusTarget, setStatusTarget] = useState<{ year: AcademicYear; status: 'active' | 'closed' } | null>(null)
  const [activateTarget, setActivateTarget] = useState<AcademicYear | null>(null)
  const [copyClasses, setCopyClasses] = useState(true)

  const sorted = [...(years ?? [])].sort((a, b) => b.year - a.year)
  const isPending = statusApiMutation.isPending || activateApiMutation.isPending

  function toggleExpand(id: string, currentlyOpen: boolean) {
    setUserToggled((prev) => ({ ...prev, [id]: !currentlyOpen }))
  }

  function handleActivateClick(year: AcademicYear) {
    if (activeYear && activeYear.id !== year.id) {
      setCopyClasses(true)
      setActivateTarget(year)
      return
    }
    activateApiMutation.mutate({
      id: year.id,
      closeActiveYear: false,
    })
  }

  function handleReactivateClick(year: AcademicYear) {
    setStatusTarget({ year, status: 'active' })
  }

  function handleCloseClick(year: AcademicYear) {
    setStatusTarget({ year, status: 'closed' })
  }

  function confirmActivate() {
    if (!activateTarget) return
    const hasOtherActive = !!activeYear && activeYear.id !== activateTarget.id
    activateApiMutation.mutate({
      id: activateTarget.id,
      closeActiveYear: hasOtherActive,
      copyClasses: hasOtherActive && copyClasses,
      activeYearId: activeYear?.id,
    })
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Anos Letivos"
        subtitle={`${years?.length ?? 0} anos cadastrados`}
        actions={
          <Button size="sm" onClick={() => { setEditingYear(undefined); setYearDialog(true) }}>
            <Plus className="h-4 w-4 mr-1" /> Novo ano letivo
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton />
      ) : sorted.length === 0 ? (
        <Surface>
          <div className="py-12 px-4 text-center space-y-3 max-w-md mx-auto">
            <p className="text-base font-semibold text-foreground">Nenhum ano letivo cadastrado</p>
            <p className="text-sm text-muted-foreground">
              O ano letivo organiza bimestres/trimestres, turmas, matrículas e diários da escola. Comece criando o ano atual.
            </p>
            <Button size="sm" onClick={() => { setEditingYear(undefined); setYearDialog(true) }}>
              <Plus className="h-4 w-4 mr-1" /> Criar primeiro ano letivo
            </Button>
          </div>
        </Surface>
      ) : (
        <div className="space-y-3">
          {sorted.map((year) => {
            const isOpen = userToggled[year.id] ?? (year.status === 'active' || sorted[0]?.id === year.id)
            return (
              <div
                key={year.id}
                className="rounded-xl overflow-hidden"
                style={{ border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))', boxShadow: 'var(--shadow-sm)' }}
              >
                {/* Cabeçalho do ano */}
                <div className="flex items-center gap-3 px-5 py-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    aria-label={isOpen ? 'Recolher períodos' : 'Expandir períodos'}
                    onClick={() => toggleExpand(year.id, isOpen)}
                  >
                    {isOpen
                      ? <ChevronDown size={16} style={{ color: 'hsl(var(--muted-foreground))' }} />
                      : <ChevronRight size={16} style={{ color: 'hsl(var(--muted-foreground))' }} />}
                  </Button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm" style={{ color: 'hsl(var(--primary))' }}>
                        {year.name}
                      </span>
                      <StatusBadge status={year.status} kind="year" />
                      <span className="text-[11px] text-muted-foreground">
                        {YEAR_STATUS_DESCRIPTIONS[year.status]}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {fmtDate(year.startDate)} – {fmtDate(year.endDate)}
                      {year.registrationStart && (
                        <span className="ml-2">· Matrículas: {fmtDate(year.registrationStart)} – {year.registrationEnd ? fmtDate(year.registrationEnd) : '?'}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {year.status === 'planning' && (
                      <Button
                        variant="outline"
                        size="sm"
                        title="Ativar"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleActivateClick(year)}
                        disabled={isPending}
                      >
                        <RefreshCw size={11} />
                        Ativar
                      </Button>
                    )}
                    {year.status === 'active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        title="Encerrar"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleCloseClick(year)}
                        disabled={isPending}
                      >
                        <RefreshCw size={11} />
                        Encerrar
                      </Button>
                    )}
                    {year.status === 'closed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        title="Reativar"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleReactivateClick(year)}
                        disabled={isPending}
                      >
                        <RotateCcw size={11} />
                        Reativar
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Editar ano letivo"
                      onClick={() => { setEditingYear(year); setYearDialog(true) }}
                    >
                      <Pencil size={13} style={{ color: 'hsl(var(--muted-foreground))' }} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Excluir ano letivo"
                      onClick={() => setDeleteTarget(year.id)}
                    >
                      <Trash2 size={13} style={{ color: 'hsl(var(--destructive))' }} />
                    </Button>
                  </div>
                </div>

                {isOpen && <PeriodsSection year={year} />}
              </div>
            )
          })}
        </div>
      )}

      <YearDialog
        open={yearDialog}
        editing={editingYear}
        onClose={() => { setYearDialog(false); setEditingYear(undefined) }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onConfirm={() => {
          deleteYearApiMutation.mutate(deleteTarget!)
        }}
        onCancel={() => setDeleteTarget(null)}
        title="Excluir ano letivo"
        description="Todos os períodos vinculados também serão removidos. Esta ação não pode ser desfeita."
      />

      <ConfirmDialog
        open={!!statusTarget}
        onConfirm={() => {
          if (!statusTarget) return
          statusApiMutation.mutate({ id: statusTarget.year.id, status: statusTarget.status })
        }}
        onCancel={() => setStatusTarget(null)}
        title={statusTarget?.status === 'closed' ? 'Encerrar ano letivo' : 'Reativar ano letivo'}
        description={
          statusTarget?.status === 'closed'
            ? `O ano letivo "${statusTarget.year.name}" será encerrado e ficará disponível apenas como histórico. Turmas, notas e períodos existentes serão preservados.`
            : activeYear && activeYear.id !== statusTarget?.year.id
              ? `Já existe outro ano letivo ativo ("${activeYear.name}"). Encerre-o antes de reativar "${statusTarget?.year.name}".`
              : `O ano letivo "${statusTarget?.year.name}" voltará a ficar ativo para novas turmas, avaliações e notas.`
        }
        confirmLabel={statusTarget?.status === 'closed' ? 'Encerrar' : 'Reativar'}
        cancelLabel="Cancelar"
      />

      <Dialog
        open={!!activateTarget}
        onOpenChange={(open) => {
          if (!open) {
            setActivateTarget(null)
            setCopyClasses(true)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ativar ano letivo</DialogTitle>
            <DialogDescription>
              <span className="block">
                Para ativar "{activateTarget?.name}", o ano letivo atual
                {activeYear ? ` ("${activeYear.name}")` : ''} será encerrado e mantido como histórico.
              </span>
              <span className="mt-2 block">
                Alunos com notas completas, média mínima em todas as disciplinas e frequência suficiente serão colocados na série seguinte, no mesmo turno e em uma turma com vaga. Casos incompletos, abaixo da regra ou sem vaga ficarão para revisão.
              </span>
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-2 rounded-lg border p-3 text-sm cursor-pointer">
            <Checkbox
              checked={copyClasses}
              onCheckedChange={(checked) => setCopyClasses(checked === true)}
              aria-label="Copiar turmas do ano letivo atual"
            />
            <span>
              Copiar turmas do ano letivo atual
              <span className="block text-xs text-muted-foreground">
                Cria novas turmas com nome, série e turno neste ano. Alunos, notas e avaliações não são copiados.
              </span>
            </span>
          </label>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => { setActivateTarget(null); setCopyClasses(true) }}>
              Cancelar
            </Button>
            <Button type="button" onClick={confirmActivate} disabled={activateApiMutation.isPending}>
              {activateApiMutation.isPending ? 'Ativando…' : 'Encerrar atual e ativar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!promotionReport} onOpenChange={(open) => !open && setPromotionReport(null)}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resultado da promoção anual</DialogTitle>
            <DialogDescription>
              {promotionReport?.promoted ?? 0} promovidos · {promotionReport?.held ?? 0} para revisão · {promotionReport?.terminalSeries ?? 0} concluintes
            </DialogDescription>
          </DialogHeader>
          {promotionReport?.blockedReason && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              A promoção automática não foi executada: {{
                source_year_has_no_academic_periods: 'o ano anterior não tem períodos letivos.',
                source_year_has_no_classes: 'o ano anterior não tem turmas.',
                school_promotion_rules_unavailable: 'as regras da escola não estão disponíveis.',
              }[promotionReport.blockedReason] ?? 'a configuração está incompleta.'}
            </p>
          )}
          <div className="space-y-2">
            {(promotionReport?.decisions ?? []).map((decision) => (
              <div key={`${decision.studentId}-${decision.outcome}`} className="flex items-start justify-between gap-3 rounded-md border p-3 text-sm">
                <span className="font-medium">{decision.studentName}</span>
                <span className="text-right text-muted-foreground">
                  {decision.outcome === 'promoted' ? 'Promovido' : decision.outcome === 'terminal' ? 'Concluinte: finalizar manualmente' : decision.outcome === 'already_placed' ? 'Já alocado' : (PROMOTION_REASON_LABELS[decision.reason] ?? 'Revisar manualmente')}
                </span>
              </div>
            ))}
            {promotionReport?.decisions.length === 0 && !promotionReport?.blockedReason && (
              <p className="text-sm text-muted-foreground">Nenhum aluno matriculado no ano encerrado.</p>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setPromotionReport(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
