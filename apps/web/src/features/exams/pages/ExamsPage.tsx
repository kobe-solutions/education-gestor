import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChartNoAxesColumn, Plus, Trash2 } from 'lucide-react'
import type { ExamSummary } from '@education-gestor/types'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { useTopicSeries } from '../../questions/hooks/useQuestions'
import { LevelBar, LevelLegend } from '../components/LevelBar'
import { useDeleteExam, useExamOptions, useExams } from '../hooks/useExams'
import { describeExam, formatPercent } from '../labels'

const PAGE_SIZE = 20

export function ExamsPage() {
  const [subjectId, setSubjectId] = useState('')
  const [serieId, setSerieId] = useState('')
  const [classId, setClassId] = useState('')
  const [page, setPage] = useState(1)
  const [toDelete, setToDelete] = useState<ExamSummary | null>(null)
  useEffect(() => setPage(1), [subjectId, serieId, classId])

  const { subjects, getClasses } = useExamOptions()
  const { data: series = [] } = useTopicSeries()
  const { data, isLoading, isError, refetch } = useExams({
    subjectId: subjectId || undefined,
    serieId: serieId || undefined,
    classId: classId || undefined,
    page,
    limit: PAGE_SIZE,
  })
  const deleteMutation = useDeleteExam()
  const exams = data?.data ?? []

  // Excluir a última prova de uma página deixaria a lista vazia.
  useEffect(() => {
    if (data && page > 1 && data.data.length === 0) setPage(page - 1)
  }, [data, page])

  // As faixas são de cada prova: a legenda só as mostra quando valem para todas da página.
  const sharedLimits = exams.every((exam) => (['criticalMin', 'intermediateMin', 'adequateMin'] as const).every((key) => exam[key] === exams[0][key]))
    ? exams[0]
    : undefined
  const hasFilters = !!(subjectId || serieId || classId)
  const newExamLink = <Link to="/exams/new" className={buttonVariants()}><Plus />Nova prova</Link>

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHead
        title="Análise de dados"
        subtitle="Escolha uma prova e uma turma para ver o que os alunos acertaram, erraram e precisam retomar."
        actions={newExamLink}
      />

      <section aria-label="Filtros" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3">
        <FilterSelect
          id="exam-filter-subject"
          label="Disciplina"
          allLabel="Todas as disciplinas"
          value={subjectId}
          options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          onChange={(value) => { setSubjectId(value); setClassId('') }}
        />
        <FilterSelect
          id="exam-filter-serie"
          label="Série"
          allLabel="Todas as séries"
          value={serieId}
          options={series.map((serie) => ({ value: serie.id, label: `${serie.name} · ${serie.educationLevelName}` }))}
          onChange={setSerieId}
        />
        <FilterSelect
          id="exam-filter-class"
          label="Turma"
          allLabel="Todas as turmas"
          value={classId}
          options={getClasses(subjectId).map((item) => ({ value: item.id, label: item.name }))}
          onChange={setClassId}
        />
      </section>

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-32 w-full rounded-xl" />)}</div>
      ) : isError ? (
        <EmptyState icon={ChartNoAxesColumn} title="Não foi possível carregar as provas" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
      ) : exams.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ChartNoAxesColumn}
            title={hasFilters ? 'Nenhuma prova encontrada' : 'Nenhuma prova cadastrada ainda'}
            description={hasFilters ? 'Mude os filtros.' : 'Cadastre a primeira prova com o gabarito e o assunto de cada questão.'}
            action={hasFilters ? undefined : newExamLink}
          />
        </div>
      ) : (
        <>
          <LevelLegend limits={sharedLimits} />
          <ul className="space-y-5">
            {exams.map((exam) => <ExamCard key={exam.id} exam={exam} onDelete={() => setToDelete(exam)} />)}
          </ul>
          <DataTablePagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Excluir prova"
        description={`A prova "${toDelete?.title ?? ''}" e todas as respostas lançadas nela serão apagadas. Esta ação não pode ser desfeita.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteMutation.mutate(toDelete.id)
          setToDelete(null)
        }}
      />
    </div>
  )
}

function ExamCard({ exam, onDelete }: { exam: ExamSummary; onDelete: () => void }) {
  return (
    <li className="rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold leading-snug">{exam.title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{describeExam(exam, exam.questionCount, formatDateBR(exam.date))}</p>
        </div>
        {exam.canEdit && <Button variant="ghost" size="icon-lg" aria-label={`Excluir ${exam.title}`} title="Excluir prova" className="text-destructive" onClick={onDelete}><Trash2 /></Button>}
      </div>
      <ul className="mt-4 divide-y border-t">
        {exam.classes.map((item) => (
          <li key={item.id} className="grid items-center gap-x-5 gap-y-3 py-4 last:pb-0 min-[900px]:grid-cols-[10rem_1fr_auto]">
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{item.name}</h3>
              <p className="text-[13px] text-muted-foreground">{item.present + item.absent} de {item.total} lançados</p>
            </div>
            {item.present === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma resposta lançada ainda.</p>
            ) : (
              <div className="flex items-center gap-4">
                <LevelBar levels={item.levels} />
                <p className="w-16 shrink-0 leading-tight"><span className="block text-lg font-bold tabular-nums">{formatPercent(item.percent)}</span><span className="text-[13px] text-muted-foreground">de acerto</span></p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Link to={`/exams/${exam.id}/answers?classId=${item.id}`} aria-label={`Respostas de ${item.name} em ${exam.title}`} className={buttonVariants({ variant: 'outline' })}>Respostas</Link>
              <Link to={`/exams/${exam.id}/results?classId=${item.id}`} aria-label={`Ver resultado de ${item.name} em ${exam.title}`} className={buttonVariants()}>Ver resultado</Link>
            </div>
          </li>
        ))}
      </ul>
    </li>
  )
}
