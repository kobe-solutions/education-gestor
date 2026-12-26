import { useState } from 'react'
import { Link } from 'react-router'
import { ClipboardCheck, Plus, Trash2 } from 'lucide-react'
import type { ExamClassSummary, ExamSummary } from '@education-gestor/types'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { ExamFilters } from '../components/ExamFilters'
import { KindBadge } from '../components/KindBadge'
import { PAGE_SIZE, useExamList } from '../hooks/useExamList'
import { useDeleteExam } from '../hooks/useExams'
import { describeExam, getKind } from '../labels'

const createLinks = (
  <>
    <Link to="/activities/new?kind=activity" className={buttonVariants({ variant: 'outline' })}><Plus />{getKind('activity').create}</Link>
    <Link to="/activities/new?kind=mock_exam" className={buttonVariants()}><Plus />{getKind('mock_exam').create}</Link>
  </>
)

export function ActivitiesPage() {
  const { query, exams, total, page, setPage, hasFilters, filters } = useExamList()
  const [toDelete, setToDelete] = useState<ExamSummary | null>(null)
  const deleteMutation = useDeleteExam()

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHead title="Simulados e Atividades" subtitle="Monte a avaliação e registre o que cada aluno respondeu." actions={createLinks} />
      <ExamFilters filters={filters} />

      {query.isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-32 w-full rounded-xl" />)}</div>
      ) : query.isError ? (
        <EmptyState icon={ClipboardCheck} title="Não foi possível carregar as avaliações" action={<Button variant="outline" onClick={() => query.refetch()}>Tentar novamente</Button>} />
      ) : exams.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ClipboardCheck}
            title={hasFilters ? 'Nenhuma avaliação encontrada' : 'Nenhum simulado ou atividade ainda'}
            description={hasFilters ? 'Mude os filtros.' : 'Monte o primeiro com questões do banco, avulsas ou só com o gabarito.'}
            action={hasFilters ? undefined : <div className="flex flex-wrap justify-center gap-2">{createLinks}</div>}
          />
        </div>
      ) : (
        <>
          <ul className="space-y-5">
            {exams.map((exam) => <ActivityCard key={exam.id} exam={exam} onDelete={() => setToDelete(exam)} />)}
          </ul>
          <DataTablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={`Excluir ${toDelete ? getKind(toDelete.kind).name : ''}`}
        description={`"${toDelete?.title ?? ''}" e todos os resultados registrados serão apagados. Esta ação não pode ser desfeita.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteMutation.mutate(toDelete.id)
          setToDelete(null)
        }}
      />
    </div>
  )
}

/** Ausente conta como registrado. */
function describeProgress({ present, absent, total }: ExamClassSummary) {
  const registered = present + absent
  if (total === 0) return 'Nenhum aluno nesta turma'
  if (registered === 0) return 'Sem resultados'
  return registered === total ? 'Resultados completos' : `${registered} de ${total} registrados`
}

function ActivityCard({ exam, onDelete }: { exam: ExamSummary; onDelete: () => void }) {
  return (
    <li className="rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <KindBadge kind={exam.kind} />
          <h2 className="break-words text-lg font-semibold leading-snug">{exam.title}</h2>
          <p className="text-sm text-muted-foreground">{describeExam(exam, exam.questionCount, formatDateBR(exam.date))}</p>
        </div>
        {exam.canEdit && <Button variant="ghost" size="icon-lg" aria-label={`Excluir ${exam.title}`} title="Excluir" className="text-destructive" onClick={onDelete}><Trash2 /></Button>}
      </div>
      <Link to={`/activities/${exam.id}/edit`} aria-label={`Questões e gabarito de ${exam.title}`} className={buttonVariants({ variant: 'outline', className: 'mt-3' })}>Questões e gabarito</Link>
      <ul className="mt-4 divide-y border-t">
        {exam.classes.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-4 last:pb-0">
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{item.name}</h3>
              <p className="text-sm text-muted-foreground">{describeProgress(item)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.present > 0 && <Link to={`/exams/${exam.id}/results?classId=${item.id}`} aria-label={`Ver análise de ${item.name} em ${exam.title}`} className={buttonVariants({ variant: 'outline' })}>Ver análise</Link>}
              <Link to={`/activities/${exam.id}/answers?classId=${item.id}`} aria-label={`Registrar resultados de ${item.name} em ${exam.title}`} className={buttonVariants()}>Registrar resultados</Link>
            </div>
          </li>
        ))}
      </ul>
    </li>
  )
}
