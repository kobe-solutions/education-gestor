import { Link, useParams, useSearchParams } from 'react-router'
import { ChartNoAxesColumn, ClipboardList } from 'lucide-react'
import type { Exam, ExamResults } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { alternativeLetter } from '../../questions/labels'
import { OutcomeLegend, OutcomeMark } from '../components/OutcomeMark'
import { PercentBar } from '../components/PercentBar'
import { useExam, useExamResults } from '../hooks/useExams'
import { formatNumber, formatPercent, getLevel, LEVELS, shortTopic } from '../labels'

export function ExamResultsPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: exam, isLoading } = useExam(id)
  const classes = exam?.classes.filter((item) => item.canAccess) ?? []
  const classId = classes.find((item) => item.id === searchParams.get('classId'))?.id ?? ''
  const { data: results, isLoading: isLoadingResults, isError, refetch } = useExamResults(exam?.id, classId)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (!exam) return <EmptyState icon={ChartNoAxesColumn} title="Prova não encontrada" action={<Link to="/exams" className={buttonVariants({ variant: 'outline' })}>Ver provas</Link>} />

  const answersLink = (
    <Link to={`/exams/${exam.id}/answers${classId ? `?classId=${classId}` : ''}`} className={buttonVariants({ variant: 'outline' })}><ClipboardList />Lançar respostas</Link>
  )

  return (
    <div className="space-y-4">
      <PageHead title="Resultado da prova" subtitle={`${exam.title} · ${exam.subjectName} · ${formatDateBR(exam.date)}`} actions={answersLink} />
      {classes.length > 1 && (
        <div className="max-w-xs">
          <FilterSelect
            id="results-class"
            label="Turma"
            allLabel="Todas as turmas"
            value={classId}
            options={classes.map((item) => ({ value: item.id, label: item.name }))}
            onChange={(value) => setSearchParams(value ? { classId: value } : {}, { replace: true })}
          />
        </div>
      )}

      {isLoadingResults ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : isError || !results ? (
        <EmptyState icon={ChartNoAxesColumn} title="Não foi possível carregar os resultados" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
      ) : results.summary.present === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ChartNoAxesColumn}
            title="Nenhuma resposta lançada ainda"
            description={`${results.summary.absent} ausentes e ${results.summary.pending} sem lançamento.`}
            action={answersLink}
          />
        </div>
      ) : (
        <>
          <Summary results={results} exam={exam} />
          <Topics results={results} />
          <AnswerMap results={results} showClass={classes.length > 1 && !classId} />
        </>
      )}
    </div>
  )
}

function Summary({ results: { summary }, exam }: { results: ExamResults; exam: Exam }) {
  const ranges = {
    very_critical: `menos de ${exam.criticalMin}%`,
    critical: `de ${exam.criticalMin}% a menos de ${exam.intermediateMin}%`,
    intermediate: `de ${exam.intermediateMin}% a menos de ${exam.adequateMin}%`,
    adequate: `${exam.adequateMin}% ou mais`,
  }
  return (
    <section aria-label="Resumo" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LEVELS.map((level) => (
          <div key={level.value} className="rounded-xl border bg-card p-4 shadow-sm">
            <Badge variant={level.variant}>{level.label}</Badge>
            <p className="mt-2 text-2xl font-bold">{summary.levels[level.value]} <span className="text-sm font-normal text-muted-foreground">{summary.levels[level.value] === 1 ? 'aluno' : 'alunos'}</span></p>
            <p className="text-xs text-muted-foreground">{ranges[level.value]} de acertos</p>
          </div>
        ))}
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 rounded-xl border bg-card p-4">
        {[
          ['Nota média', formatNumber(summary.averageGrade)],
          ['Média de acertos', formatPercent(summary.averagePercent)],
          ['Presentes', summary.present],
          ['Ausentes', summary.absent],
          ['Sem lançamento', summary.pending],
          ['Respostas em branco', summary.blankAnswers],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Ausentes e alunos sem lançamento não entram nas médias. A nota é arredondada para o 0,5 mais próximo.</p>
    </section>
  )
}

function Topics({ results }: { results: ExamResults }) {
  return (
    <section aria-labelledby="topics-title" className="rounded-xl border bg-card p-4">
      <h2 id="topics-title" className="text-base font-semibold">Acertos por assunto</h2>
      <p className="text-sm text-muted-foreground">Do mais fraco para o mais forte.</p>
      <ul className="mt-3 divide-y">
        {results.topics.map((topic) => (
          <li key={topic.topicId} className="grid items-center gap-2 py-3 sm:grid-cols-2 sm:gap-6">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{shortTopic(topic)}</p>
              <p className="text-xs text-muted-foreground">{topic.questionCount} {topic.questionCount === 1 ? 'questão' : 'questões'} · {topic.correct} acertos em {topic.total} respostas</p>
            </div>
            <PercentBar percent={topic.percent} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function AnswerMap({ results, showClass }: { results: ExamResults; showClass: boolean }) {
  return (
    <section aria-labelledby="map-title" className="space-y-3 rounded-xl border bg-card p-4">
      <h2 id="map-title" className="text-base font-semibold">Mapa de acertos</h2>
      <OutcomeLegend />
      {/* `relative` prende os textos `sr-only` na área rolável; sem ele a página toda rola na horizontal. */}
      <div className="relative overflow-x-auto">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-40 border-b border-r bg-card py-2 pr-3 text-left font-medium sm:min-w-56">Aluno</th>
              <th scope="col" className="border-b px-3 py-2 text-left font-medium">Nota</th>
              <th scope="col" className="border-b px-3 py-2 text-left font-medium">Acertos</th>
              <th scope="col" className="border-b px-3 py-2 text-left font-medium">Nível</th>
              {results.questions.map((question) => (
                <th key={question.id} scope="col" title={shortTopic(question)} className="border-b px-1 py-2 text-center font-medium">
                  {question.number}
                  <span className="block text-xs font-normal text-muted-foreground"><span className="sr-only">Gabarito </span>{alternativeLetter(question.correctIndex)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {results.students.map((student) => {
              const answers = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
              const level = student.score && getLevel(student.score.level)
              return (
                <tr key={student.studentId}>
                  <th scope="row" className="sticky left-0 z-10 max-w-40 border-b border-r bg-card py-2 pr-3 text-left font-normal sm:max-w-56">
                    <Link to={`/exams/students/${student.studentId}`} title={student.studentName} className="block truncate text-primary underline-offset-4 hover:underline">{student.studentName}</Link>
                    {showClass && <span className="text-xs text-muted-foreground">{student.className}</span>}
                  </th>
                  {student.score && level ? (
                    <>
                      <td className="border-b px-3 py-2 font-semibold tabular-nums">{formatNumber(student.score.grade)}</td>
                      <td className="whitespace-nowrap border-b px-3 py-2 tabular-nums">{student.score.correct} de {student.score.total} ({formatPercent(student.score.percent)})</td>
                      <td className="border-b px-3 py-2"><Badge variant={level.variant}>{level.label}</Badge></td>
                      {results.questions.map((question) => (
                        <td key={question.id} className="border-b px-1 py-2 text-center"><OutcomeMark answer={answers.get(question.id)} correctIndex={question.correctIndex} /></td>
                      ))}
                    </>
                  ) : (
                    <td colSpan={results.questions.length + 3} className="border-b px-3 py-2 text-muted-foreground">{student.status === 'absent' ? 'Ausente' : 'Sem lançamento'}</td>
                  )}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="sticky left-0 z-10 border-r bg-card py-2 pr-3 text-left font-medium">Acertos na questão</th>
              <td colSpan={3} />
              {results.questions.map((question) => (
                <td key={question.id} className="px-1 py-2 text-center text-xs tabular-nums">{question.percent === null ? '—' : `${Math.round(question.percent)}%`}</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
