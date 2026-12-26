import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChartNoAxesColumn, Users } from 'lucide-react'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { AnswerGrid } from '../components/AnswerGrid'
import { useClassAnswers, useExam } from '../hooks/useExams'

export function ExamAnswersPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dirty, setDirty] = useState(false)
  const { data: exam, isLoading } = useExam(id)
  const classes = exam?.classes.filter((item) => item.canAccess) ?? []
  const classId = classes.find((item) => item.id === searchParams.get('classId'))?.id ?? classes[0]?.id ?? ''
  const { data: answers, isLoading: isLoadingAnswers, isError, refetch } = useClassAnswers(id, classId)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (!exam) return <EmptyState icon={ChartNoAxesColumn} title="Prova não encontrada" action={<Link to="/exams" className={buttonVariants({ variant: 'outline' })}>Ver provas</Link>} />

  function changeClass(value: string | null) {
    if (!value || value === classId) return
    if (dirty && !window.confirm('Você tem alterações não salvas. Deseja trocar de turma mesmo assim?')) return
    setDirty(false)
    setSearchParams({ classId: value }, { replace: true })
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="Lançar respostas"
        subtitle={`${exam.title} · ${exam.subjectName} · ${formatDateBR(exam.date)}`}
        actions={<Link to={`/exams/${exam.id}/results?classId=${classId}`} className={buttonVariants({ variant: 'outline' })}><ChartNoAxesColumn />Ver resultados</Link>}
      />
      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="answers-class">Turma</Label>
        <Select value={classId} onValueChange={changeClass} items={classes.map((item) => ({ value: item.id, label: item.name }))}>
          <SelectTrigger id="answers-class" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{classes.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {isLoadingAnswers ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : isError || !answers ? (
        <EmptyState icon={Users} title="Não foi possível carregar as respostas" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
      ) : answers.students.length === 0 ? (
        <div className="rounded-xl border bg-card"><EmptyState icon={Users} title="Nenhum aluno nesta turma" description="Matricule os alunos na turma para lançar as respostas." /></div>
      ) : (
        <AnswerGrid key={classId} examId={exam.id} classId={classId} questions={exam.questions} students={answers.students} onDirtyChange={setDirty} />
      )}
    </div>
  )
}
