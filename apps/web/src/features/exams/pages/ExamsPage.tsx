import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChartNoAxesColumn } from 'lucide-react'
import type { ExamSummary } from '@education-gestor/types'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Checkbox } from '../../../components/ui/checkbox'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { ExamEvolutionPanel } from '../components/ExamEvolutionPanel'
import { ExamFilters } from '../components/ExamFilters'
import { KindBadge } from '../components/KindBadge'
import { LevelBar, LevelLegend } from '../components/LevelBar'
import { PAGE_SIZE, useExamList } from '../hooks/useExamList'
import { useExamCompare } from '../hooks/useExams'
import { describeExam, formatPercent } from '../labels'

type ViewMode = 'list' | 'compare'

const MAX_COMPARE = 10

function comparableKey(exam: ExamSummary) {
  return `${exam.kind}:${exam.subjectId}`
}

export function ExamsPage() {
  const [view, setView] = useState<ViewMode>('list')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const { query, exams, total, page, setPage, hasFilters, filters } = useExamList({ hasResults: true })
  const classId = filters.classId

  const compareQuery = useExamCompare(classId, selectedIds)

  useEffect(() => {
    setSelectedIds([])
  }, [classId, view])

  const sharedLimits = exams.every((exam) => (['criticalMin', 'intermediateMin', 'adequateMin'] as const).every((key) => exam[key] === exams[0][key]))
    ? exams[0]
    : undefined
  const activitiesLink = <Link to="/activities" className={buttonVariants()}>Ir para Simulados e Atividades</Link>

  const compareCandidates = useMemo(() => {
    if (!classId) return []
    return exams
      .map((exam) => {
        const classRow = exam.classes.find((item) => item.id === classId)
        return classRow && classRow.present > 0 ? { exam, classRow } : null
      })
      .filter((item): item is { exam: ExamSummary; classRow: ExamSummary['classes'][number] } => item !== null)
  }, [classId, exams])

  const selectionKey = selectedIds.length > 0
    ? compareCandidates.find((item) => item.exam.id === selectedIds[0])?.exam
    : undefined
  const selectionComparable = selectionKey ? comparableKey(selectionKey) : null

  function toggleExam(exam: ExamSummary, checked: boolean) {
    setSelectedIds((current) => {
      if (!checked) return current.filter((id) => id !== exam.id)
      if (current.includes(exam.id) || current.length >= MAX_COMPARE) return current
      if (current.length > 0) {
        const anchor = compareCandidates.find((item) => item.exam.id === current[0])?.exam
        if (anchor && comparableKey(exam) !== comparableKey(anchor)) return current
      }
      return [...current, exam.id]
    })
  }

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHead
        title="Análise de dados"
        subtitle="Escolha uma avaliação e uma turma para ver o que os alunos acertaram, erraram e precisam retomar."
      />
      <div role="group" aria-label="Visualização" className="flex flex-wrap gap-1.5">
        <Button variant={view === 'list' ? 'default' : 'outline'} aria-pressed={view === 'list'} onClick={() => setView('list')}>Por avaliação</Button>
        <Button variant={view === 'compare' ? 'default' : 'outline'} aria-pressed={view === 'compare'} onClick={() => setView('compare')}>Comparar evolução</Button>
      </div>
      <ExamFilters filters={filters} />

      {query.isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-32 w-full rounded-xl" />)}</div>
      ) : query.isError ? (
        <EmptyState icon={ChartNoAxesColumn} title="Não foi possível carregar as avaliações" action={<Button variant="outline" onClick={() => query.refetch()}>Tentar novamente</Button>} />
      ) : exams.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ChartNoAxesColumn}
            title={hasFilters ? 'Nenhuma avaliação encontrada' : 'Nenhum resultado registrado ainda'}
            description={hasFilters ? 'Mude os filtros.' : 'Registre os resultados em Simulados e Atividades para ver a análise.'}
            action={hasFilters ? undefined : activitiesLink}
          />
        </div>
      ) : view === 'compare' ? (
        <CompareView
          classId={classId}
          candidates={compareCandidates}
          selectedIds={selectedIds}
          selectionComparable={selectionComparable}
          onToggle={toggleExam}
          compareQuery={compareQuery}
          page={page}
          total={total}
          onPageChange={setPage}
        />
      ) : (
        <>
          <LevelLegend limits={sharedLimits} />
          <ul className="space-y-5">
            {exams.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
          </ul>
          <DataTablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}

interface CompareViewProps {
  classId: string
  candidates: { exam: ExamSummary; classRow: ExamSummary['classes'][number] }[]
  selectedIds: string[]
  selectionComparable: string | null
  onToggle: (exam: ExamSummary, checked: boolean) => void
  compareQuery: ReturnType<typeof useExamCompare>
  page: number
  total: number
  onPageChange: (page: number) => void
}

function CompareView({ classId, candidates, selectedIds, selectionComparable, onToggle, compareQuery, page, total, onPageChange }: CompareViewProps) {
  if (!classId) {
    return (
      <div className="rounded-xl border bg-card">
        <EmptyState icon={ChartNoAxesColumn} title="Escolha uma turma" description="No filtro acima, selecione a turma para listar os simulados com resultados e montar o comparativo." />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section aria-label="Seleção" className="rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5">
        <h2 className="text-lg font-semibold">Selecione as avaliações</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Marque de dois a dez avaliações do mesmo tipo e disciplina. {selectedIds.length > 0 && `${selectedIds.length} selecionado${selectedIds.length === 1 ? '' : 's'}.`}
        </p>
        {candidates.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhuma avaliação com resultados nesta turma na página atual. Mude os filtros ou a página da lista.</p>
        ) : (
          <ul className="mt-4 divide-y border-t">
            {candidates.map(({ exam, classRow }) => {
              const checked = selectedIds.includes(exam.id)
              const sameGroup = !selectionComparable || comparableKey(exam) === selectionComparable
              const disabled = !sameGroup && !checked
              return (
                <li key={exam.id} className="flex flex-wrap items-center gap-3 py-4 min-[900px]:flex-nowrap">
                  <Checkbox
                    id={`compare-${exam.id}`}
                    checked={checked}
                    disabled={disabled || (!checked && selectedIds.length >= MAX_COMPARE)}
                    onCheckedChange={(value) => {
                      if (value === true && disabled) return
                      onToggle(exam, value === true)
                    }}
                    aria-label={`Incluir ${exam.title} no comparativo`}
                  />
                  <label
                    htmlFor={disabled ? undefined : `compare-${exam.id}`}
                    className={cn('min-w-0 flex-1 space-y-1', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}
                  >
                    <KindBadge kind={exam.kind} />
                    <span className="block font-semibold leading-snug">{exam.title}</span>
                    <span className="block text-sm text-muted-foreground">{describeExam(exam, exam.questionCount, formatDateBR(exam.date))}</span>
                  </label>
                  <div className="flex w-full items-center gap-4 min-[900px]:w-auto">
                    <LevelBar levels={classRow.levels} />
                    <p className="w-16 shrink-0 leading-tight">
                      <span className="block text-lg font-bold tabular-nums">{formatPercent(classRow.percent)}</span>
                      <span className="text-[13px] text-muted-foreground">de acerto</span>
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-4 border-t pt-4">
          <DataTablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={onPageChange} />
        </div>
      </section>

      {selectedIds.length < 2 ? (
        <p className="text-center text-sm text-muted-foreground">Selecione pelo menos mais uma avaliação para ver a evolução.</p>
      ) : (
        <ExamEvolutionPanel
          comparison={compareQuery.data}
          isLoading={compareQuery.isLoading}
          isError={compareQuery.isError}
          onRetry={() => compareQuery.refetch()}
        />
      )}
    </div>
  )
}

function ExamCard({ exam }: { exam: ExamSummary }) {
  return (
    <li className="rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5">
      <div className="min-w-0 space-y-1.5">
        <KindBadge kind={exam.kind} />
        <h2 className="break-words text-lg font-semibold leading-snug">{exam.title}</h2>
        <p className="text-sm text-muted-foreground">{describeExam(exam, exam.questionCount, formatDateBR(exam.date))}</p>
      </div>
      <ul className="mt-4 divide-y border-t">
        {exam.classes.map((item) => (
          <li key={item.id} className="grid items-center gap-x-5 gap-y-3 py-4 last:pb-0 min-[900px]:grid-cols-[10rem_1fr_auto]">
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{item.name}</h3>
              <p className="text-[13px] text-muted-foreground">{item.present + item.absent} de {item.total} registrados</p>
            </div>
            {item.present === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum resultado registrado ainda.</p>
            ) : (
              <div className="flex items-center gap-4">
                <LevelBar levels={item.levels} />
                <p className="w-16 shrink-0 leading-tight"><span className="block text-lg font-bold tabular-nums">{formatPercent(item.percent)}</span><span className="text-[13px] text-muted-foreground">de acerto</span></p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Link to={`/activities/${exam.id}/answers?classId=${item.id}`} aria-label={`Registrar resultados de ${item.name} em ${exam.title}`} className={buttonVariants({ variant: 'outline' })}>Registrar resultados</Link>
              <Link to={`/exams/${exam.id}/results?classId=${item.id}`} aria-label={`Ver resultado de ${item.name} em ${exam.title}`} className={buttonVariants()}>Ver resultado</Link>
            </div>
          </li>
        ))}
      </ul>
    </li>
  )
}