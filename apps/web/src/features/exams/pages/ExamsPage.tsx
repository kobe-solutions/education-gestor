import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChartNoAxesColumn, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import type { ExamSummary } from '@education-gestor/types'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { useTopicSeries } from '../../questions/hooks/useQuestions'
import { useDeleteExam, useExamOptions, useExams } from '../hooks/useExams'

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

  const hasFilters = !!(subjectId || serieId || classId)
  const newExamLink = <Link to="/exams/new" className={buttonVariants()}><Plus />Nova prova</Link>

  return (
    <div className="space-y-4">
      <PageHead
        title="Análise de dados"
        subtitle="Cadastre a prova, lance as respostas e veja os resultados por turma, aluno e assunto."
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
          <ul className="space-y-3">
            {exams.map((exam) => (
              <li key={exam.id} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{exam.subjectName}</Badge>
                  {exam.serieName && <Badge variant="outline">{exam.serieName}</Badge>}
                  <span className="text-xs text-muted-foreground">{formatDateBR(exam.date)}</span>
                </div>
                <h2 className="mt-2 break-words text-base font-semibold">{exam.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {exam.classes.map((item) => item.name).join(', ')} · {exam.questionCount} {exam.questionCount === 1 ? 'questão' : 'questões'} · {exam.answeredCount === 0
                    ? 'nenhum aluno com respostas'
                    : `${exam.answeredCount} ${exam.answeredCount === 1 ? 'aluno com respostas' : 'alunos com respostas'}`}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-1 border-t pt-3">
                  <Link to={`/exams/${exam.id}/results`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><ChartNoAxesColumn />Ver resultados</Link>
                  <Link to={`/exams/${exam.id}/answers`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><ClipboardList />Lançar respostas</Link>
                  {exam.canEdit && (
                    <>
                      <Link to={`/exams/${exam.id}/edit`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><Pencil />Editar</Link>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setToDelete(exam)}><Trash2 />Excluir</Button>
                    </>
                  )}
                </div>
              </li>
            ))}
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
