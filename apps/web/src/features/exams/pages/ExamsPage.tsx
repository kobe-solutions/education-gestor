import { Link } from 'react-router'
import { ChartNoAxesColumn } from 'lucide-react'
import type { ExamSummary } from '@education-gestor/types'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { ExamFilters } from '../components/ExamFilters'
import { KindBadge } from '../components/KindBadge'
import { LevelBar, LevelLegend } from '../components/LevelBar'
import { PAGE_SIZE, useExamList } from '../hooks/useExamList'
import { describeExam, formatPercent } from '../labels'

export function ExamsPage() {
  const { query, exams, total, page, setPage, hasFilters, filters } = useExamList({ hasResults: true })

  const sharedLimits = exams.every((exam) => (['criticalMin', 'intermediateMin', 'adequateMin'] as const).every((key) => exam[key] === exams[0][key]))
    ? exams[0]
    : undefined
  const activitiesLink = <Link to="/activities" className={buttonVariants()}>Ir para Simulados e Atividades</Link>

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHead
        title="Análise de dados"
        subtitle="Escolha uma avaliação e uma turma para ver o que os alunos acertaram, erraram e precisam retomar."
      />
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
