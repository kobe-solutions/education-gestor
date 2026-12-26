import { Users } from 'lucide-react'
import { EmptyState } from '../../../components/EmptyState'
import { Button } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { AnswerGrid } from '../components/AnswerGrid'
import { useClassAnswers } from '../hooks/useExams'
import { useExamContext } from './ExamLayout'

export function ExamAnswersPage() {
  const { exam, classId } = useExamContext()
  const { data: answers, isLoading, isError, refetch } = useClassAnswers(exam.id, classId)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (isError || !answers) {
    return <EmptyState icon={Users} title="Não foi possível carregar os resultados" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
  }
  if (answers.students.length === 0) {
    return <div className="rounded-xl border bg-card"><EmptyState icon={Users} title="Nenhum aluno nesta turma" description="Matricule os alunos na turma para registrar os resultados." /></div>
  }
  return <AnswerGrid key={classId} examId={exam.id} classId={classId} questions={exam.questions} students={answers.students} />
}
