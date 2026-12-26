import { Link, useParams } from 'react-router'
import { ChartNoAxesColumn } from 'lucide-react'
import type { StudentExamHistory } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { formatDateBR } from '../../../lib/format'
import { alternativeLetter } from '../../questions/labels'
import { OutcomeMark } from '../components/OutcomeMark'
import { PercentBar } from '../components/PercentBar'
import { useStudentExams } from '../hooks/useExams'
import { formatNumber, formatPercent, getLevel, getOutcome, markedLetter, OUTCOME_LABELS, shortTopic } from '../labels'

export function StudentExamsPage() {
  const { studentId } = useParams()
  const { data, isLoading } = useStudentExams(studentId)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (!data) return <EmptyState icon={ChartNoAxesColumn} title="Aluno não encontrado" action={<Link to="/exams" className={buttonVariants({ variant: 'outline' })}>Ver provas</Link>} />

  return (
    <div className="space-y-4">
      <PageHead title={data.student.name} subtitle="Acertos e erros em cada prova e evolução por assunto." />
      {data.exams.length === 0 ? (
        <div className="rounded-xl border bg-card"><EmptyState icon={ChartNoAxesColumn} title="Nenhuma prova lançada para este aluno" /></div>
      ) : (
        <>
          {data.topics.length > 0 && <TopicProgress topics={data.topics} />}
          <section aria-labelledby="student-exams-title" className="space-y-3">
            <h2 id="student-exams-title" className="text-base font-semibold">Provas</h2>
            {data.exams.map((exam, index) => <ExamDetails key={exam.id} exam={exam} defaultOpen={index === 0} />)}
          </section>
        </>
      )}
    </div>
  )
}

function TopicProgress({ topics }: { topics: StudentExamHistory['topics'] }) {
  return (
    <section aria-labelledby="progress-title" className="rounded-xl border bg-card p-4">
      <h2 id="progress-title" className="text-base font-semibold">Evolução por assunto</h2>
      <p className="text-sm text-muted-foreground">Percentual de acertos em cada prova, da mais antiga para a mais recente.</p>
      <ul className="mt-3 divide-y">
        {topics.map((topic) => (
          <li key={topic.topicId} className="grid gap-2 py-3 sm:grid-cols-2 sm:gap-6">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{shortTopic(topic)}</p>
              <p className="text-xs text-muted-foreground">{topic.subjectName}</p>
            </div>
            <ol className="space-y-2">
              {topic.points.map((point) => (
                <li key={point.examId}>
                  <p className="truncate text-xs text-muted-foreground" title={point.title}>{formatDateBR(point.date)} · {point.title} · {point.correct} de {point.total}</p>
                  <PercentBar percent={point.percent} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ExamDetails({ exam, defaultOpen }: { exam: StudentExamHistory['exams'][number]; defaultOpen: boolean }) {
  const answers = new Map(exam.answers.map((answer) => [answer.examQuestionId, answer]))
  const level = exam.score && getLevel(exam.score.level)
  const heading = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="min-w-0 break-words text-sm font-semibold">{exam.title}</span>
      {level ? <Badge variant={level.variant}>{level.label}</Badge> : <Badge variant="secondary">Ausente</Badge>}
      <span className="w-full text-xs text-muted-foreground">
        {exam.subjectName} · {exam.className} · {formatDateBR(exam.date)}
        {exam.score && ` · Nota ${formatNumber(exam.score.grade)} · ${exam.score.correct} de ${exam.score.total} acertos (${formatPercent(exam.score.percent)}) · ${exam.score.blank} em branco`}
      </span>
    </div>
  )
  if (!exam.score) return <div className="rounded-xl border bg-card p-4">{heading}</div>

  return (
    <details open={defaultOpen} className="group rounded-xl border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        {heading}
        <span className="shrink-0 text-sm font-medium text-primary"><span className="group-open:hidden">Mostrar</span><span className="hidden group-open:inline">Ocultar</span></span>
      </summary>
      <div className="border-t">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Questão</TableHead>
              <TableHead>Resultado</TableHead>
              <TableHead>Marcou</TableHead>
              <TableHead>Correta</TableHead>
              <TableHead>Assunto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {exam.questions.map((question) => {
              const answer = answers.get(question.id)
              return (
                <TableRow key={question.id}>
                  <TableCell>{question.number}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2"><OutcomeMark answer={answer} correctIndex={question.correctIndex} /><span aria-hidden>{OUTCOME_LABELS[getOutcome(answer, question.correctIndex)]}</span></span>
                  </TableCell>
                  <TableCell>{markedLetter(answer) ?? '—'}</TableCell>
                  <TableCell className="font-semibold">{alternativeLetter(question.correctIndex)}</TableCell>
                  <TableCell>{shortTopic(question)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </details>
  )
}
