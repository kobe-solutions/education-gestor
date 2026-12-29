import { Link } from 'react-router'
import type { ExamEvolutionComparison, ExamEvolutionExamSnapshot, ExamEvolutionStudentPoint } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { DifficultyBadge } from '../../questions/components/DifficultyBadge'
import { LevelBadge } from './LevelBadge'
import { LevelBar } from './LevelBar'
import { PercentBar } from './PercentBar'
import { Section } from './Section'
import { formatGrade, formatPercent, shortTopic } from '../labels'

interface ExamEvolutionPanelProps {
  comparison: ExamEvolutionComparison | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

export function ExamEvolutionPanel({ comparison, isLoading, isError, onRetry }: ExamEvolutionPanelProps) {
  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (isError) {
    return (
      <div className="rounded-xl border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível montar o comparativo.</p>
        <Button variant="outline" className="mt-3" onClick={onRetry}>Tentar novamente</Button>
      </div>
    )
  }
  if (!comparison) return null

  const { className, exams, students, topics } = comparison
  const first = exams[0]
  const last = exams[exams.length - 1]
  const classDelta = first?.summary.averagePercent != null && last?.summary.averagePercent != null
    ? Math.round((last.summary.averagePercent - first.summary.averagePercent) * 10) / 10
    : null

  return (
    <div className="space-y-5">
      <section aria-label="Resumo da evolução" className="rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5">
        <h2 className="text-lg font-semibold">Evolução da turma {className}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {exams.length} avaliações de {first.subjectName}, da mais antiga para a mais recente.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Metric label="Média inicial" value={formatPercent(first.summary.averagePercent)} />
          <Metric label="Média atual" value={formatPercent(last?.summary.averagePercent ?? null)} />
          <Metric label="Variação da turma" value={describeDelta(classDelta)} />
          <Metric label="Presentes (última)" value={last ? String(last.summary.present) : '—'} />
        </dl>
      </section>

      <Section title="Turma em cada avaliação" description="Média de acerto e distribuição por nível.">
        <ul className="space-y-4">
          {exams.map((exam) => (
            <li key={exam.id} className="grid gap-3 min-[900px]:grid-cols-[minmax(0,1fr)_1fr_auto] min-[900px]:items-center">
              <ExamTitle exam={exam} />
              <div className="flex items-center gap-4">
                <LevelBar levels={exam.summary.levels} />
                <p className="w-16 shrink-0 leading-tight">
                  <span className="block text-lg font-bold tabular-nums">{formatPercent(exam.summary.averagePercent)}</span>
                  <span className="text-[13px] text-muted-foreground">de acerto</span>
                </p>
              </div>
              <Link to={`/exams/${exam.id}/results?classId=${comparison.classId}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                Ver detalhes
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Assuntos" description="Percentual de acerto da turma em cada assunto.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Assunto</TableHead>
                {exams.map((exam) => (
                  <TableHead key={exam.id} scope="col" className="min-w-[7rem] text-right">{shortExamLabel(exam)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {topics.map((topic) => (
                <TableRow key={topic.topicId}>
                  <TableCell className="max-w-[14rem] font-medium">{shortTopic({ topicCode: topic.topicCode, topicName: topic.topicName })}</TableCell>
                  {topic.exams.map((point) => (
                    <TableCell key={point.examId} className="text-right tabular-nums">{formatPercent(point.percent)}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Dificuldade das questões" description="Média de acerto por dificuldade em cada avaliação.">
        <div className="space-y-5">
          {exams.map((exam) => (
            <div key={exam.id} className="space-y-2">
              <h3 className="text-sm font-semibold">{exam.title} · {formatDateBR(exam.date)}</h3>
              <ul className="grid gap-2 sm:grid-cols-3">
                {exam.difficulties.map((row) => (
                  <li key={String(row.difficulty)} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                    <DifficultyBadge difficulty={row.difficulty} />
                    <span className="tabular-nums font-semibold">{formatPercent(row.percent)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Alunos" description="Percentual de acerto em cada avaliação; a variação compara a primeira e a última com presença.">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Aluno</TableHead>
                {exams.map((exam) => (
                  <TableHead key={exam.id} scope="col" className="min-w-[6.5rem] text-right">{shortExamLabel(exam)}</TableHead>
                ))}
                <TableHead scope="col" className="text-right">Variação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((row) => (
                <TableRow key={row.studentId}>
                  <TableCell>
                    <Link to={`/exams/students/${row.studentId}?examId=${last?.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {row.studentName}
                    </Link>
                  </TableCell>
                  {row.exams.map((point) => (
                    <TableCell key={point.examId} className="text-right">
                      <StudentCell point={point} />
                    </TableCell>
                  ))}
                  <TableCell className={cn('text-right tabular-nums font-medium', deltaTone(row.deltaPercent))}>{describeDelta(row.deltaPercent)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Linha do tempo da média" description="Média de acerto da turma ao longo das avaliações selecionadas.">
        <ol className="space-y-3">
          {exams.map((exam, index) => {
            const prev = exams[index - 1]
            const delta = prev?.summary.averagePercent != null && exam.summary.averagePercent != null
              ? Math.round((exam.summary.averagePercent - prev.summary.averagePercent) * 10) / 10
              : null
            return (
              <li key={exam.id} className="space-y-1">
                <ExamTimelineHeader exam={exam} delta={delta} />
                <PercentBar percent={exam.summary.averagePercent ?? 0} />
              </li>
            )
          })}
        </ol>
      </Section>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function ExamTitle({ exam }: { exam: ExamEvolutionExamSnapshot }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold leading-snug">{exam.title}</p>
      <p className="text-sm text-muted-foreground">{formatDateBR(exam.date)} · {exam.questionCount} questões · {exam.summary.present} presentes</p>
    </div>
  )
}

function ExamTimelineHeader({ exam, delta }: { exam: ExamEvolutionExamSnapshot; delta: number | null }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
      <span className="font-medium">{exam.title}</span>
      <span className="tabular-nums text-muted-foreground">
        {formatPercent(exam.summary.averagePercent)}
        {delta !== null && delta !== 0 && (
          <span className={cn('ml-2 font-semibold', deltaTone(delta))}>
            {delta > 0 ? '▲' : '▼'} {Math.abs(delta)} pts
          </span>
        )}
      </span>
    </div>
  )
}

function StudentCell({ point }: { point: ExamEvolutionStudentPoint }) {
  if (point.status === 'absent') return <span className="text-muted-foreground">Ausente</span>
  if (point.status === 'pending' || point.percent === null) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="tabular-nums font-semibold">{formatPercent(point.percent)}</span>
      <span className="text-[12px] text-muted-foreground tabular-nums">{point.correct}/{point.total} · {formatGrade(point.grade)}</span>
      {point.level && <LevelBadge level={point.level} />}
    </span>
  )
}

function shortExamLabel(exam: ExamEvolutionExamSnapshot) {
  return formatDateBR(exam.date)
}

function describeDelta(delta: number | null) {
  if (delta === null) return '—'
  if (delta === 0) return 'Igual'
  return `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} pts`
}

function deltaTone(delta: number | null) {
  if (delta === null || delta === 0) return undefined
  return delta > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
}