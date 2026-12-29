import { Link, Outlet, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router'
import { ChartNoAxesColumn } from 'lucide-react'
import type { Exam } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { ExamHeader } from '../components/ExamHeader'
import { useExam, useExamResults } from '../hooks/useExams'
import { useScrollToTop } from '../hooks/useScrollToTop'

interface ExamContext { exam: Exam; classId: string }

export const useExamContext = () => useOutletContext<ExamContext>()

/** Cabeçalho comum das abas. A turma vem da URL; sem ela, vale a primeira que a pessoa pode ver. */
export function ExamLayout() {
  const { id } = useParams()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const { data: exam, isLoading } = useExam(id)
  useScrollToTop(pathname)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (!exam) return <EmptyState icon={ChartNoAxesColumn} title="Avaliação não encontrada" action={<Link to="/activities" className={buttonVariants({ variant: 'outline' })}>Ver simulados e atividades</Link>} />

  const classes = exam.classes.filter((item) => item.canAccess)
  const classId = (classes.find((item) => item.id === searchParams.get('classId')) ?? classes[0]).id
  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <ExamHeader exam={exam} classId={classId} />
      <Outlet context={{ exam, classId } satisfies ExamContext} />
    </div>
  )
}

/** Resultados da turma escolhida, ou o que mostrar no lugar enquanto não há o que analisar. */
export function useClassResults() {
  const { exam, classId } = useExamContext()
  const { data: results, isLoading, isError, refetch } = useExamResults(exam.id, classId)

  if (isLoading) return { exam, classId, fallback: <Skeleton className="h-96 w-full rounded-xl" /> }
  if (isError || !results) {
    return {
      exam, classId,
      fallback: <EmptyState icon={ChartNoAxesColumn} title="Não foi possível carregar os resultados" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />,
    }
  }
  if (results.summary.present === 0) {
    return {
      exam, classId,
      fallback: (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ChartNoAxesColumn}
            title="Ainda não há resultados nesta turma"
            action={<Link to={`/activities/${exam.id}/answers?classId=${classId}`} className={buttonVariants()}>Registrar resultados</Link>}
          />
        </div>
      ),
    }
  }
  return { exam, classId, results }
}
