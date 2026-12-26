import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, ChartNoAxesColumn } from 'lucide-react'
import type { StudentExamHistory, TopicProgressGroup } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { AnswerCell } from '../components/AnswerCell'
import { LevelBadge } from '../components/LevelBadge'
import { PercentBar } from '../components/PercentBar'
import { Section } from '../components/Section'
import { useStudentExams } from '../hooks/useExams'
import { useScrollToTop } from '../hooks/useScrollToTop'
import { describeAnswer, formatGrade, formatPercent, getKind, getLevel, shortTopic, TOPIC_GROUPS } from '../labels'

type StudentExam = StudentExamHistory['exams'][number]

export function StudentExamsPage() {
  const { studentId } = useParams()
  const [searchParams] = useSearchParams()
  const { data, isLoading } = useStudentExams(studentId, searchParams.get('examId') ?? undefined)
  useScrollToTop(studentId)

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (!data) return <EmptyState icon={ChartNoAxesColumn} title="Aluno não encontrado" action={<Link to="/exams" className={buttonVariants({ variant: 'outline' })}>Ver análise</Link>} />

  const { context } = data
  const neighbors = [['Aluno anterior', data.previousStudentId], ['Próximo aluno', data.nextStudentId]] as const
  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <Link to={context ? `/exams/${context.examId}/results${context.classId ? `?classId=${context.classId}` : ''}` : '/exams'} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden className="size-4" />{context ? 'Resultado da turma' : 'Análise de dados'}
      </Link>
      <PageHead
        title={data.student.name}
        subtitle={context ? [context.className, context.subjectName].filter(Boolean).join(' · ') : undefined}
        actions={context && neighbors.map(([label, id]) => (id
          ? <Link key={label} to={`/exams/students/${id}?examId=${context.examId}`} replace className={buttonVariants({ variant: 'outline' })}>{label}</Link>
          : <span key={label} aria-disabled className={cn(buttonVariants({ variant: 'outline' }), 'pointer-events-none opacity-50')}>{label}</span>
        ))}
      />
      {data.subjects.length > 1 && (
        <nav aria-label="Disciplina" className="flex flex-wrap gap-1.5">
          {data.subjects.map((subject) => (
            <Link
              key={subject.id}
              to={`/exams/students/${data.student.id}?examId=${subject.examId}`}
              replace
              aria-current={subject.id === context?.subjectId ? 'true' : undefined}
              className={buttonVariants({ variant: subject.id === context?.subjectId ? 'default' : 'outline' })}
            >
              {subject.name}
            </Link>
          ))}
        </nav>
      )}
      {data.kinds.length > 1 && context && (
        <nav aria-label="Tipo" className="flex flex-wrap gap-1.5">
          {data.kinds.map((item) => (
            <Link
              key={item.kind}
              to={`/exams/students/${data.student.id}?examId=${item.examId}`}
              replace
              aria-current={item.kind === context.kind ? 'true' : undefined}
              className={buttonVariants({ variant: item.kind === context.kind ? 'default' : 'outline' })}
            >
              {getKind(item.kind).plural}
            </Link>
          ))}
        </nav>
      )}
      {data.exams.length === 0 ? (
        <div className="rounded-xl border bg-card"><EmptyState icon={ChartNoAxesColumn} title="Nenhum resultado registrado para este aluno" /></div>
      ) : (
        <StudentProgress key={`${data.student.id}-${context?.examId}`} data={data} />
      )}
    </div>
  )
}

function StudentProgress({ data: { exams, comparison, context } }: { data: StudentExamHistory }) {
  const [examId, setExamId] = useState(context?.examId)
  const selected = exams.find((exam) => exam.id === examId) ?? exams[exams.length - 1]
  const words = getKind(context?.kind ?? selected.kind)
  return (
    <>
      <Section title={`Evolução ${words.inAll}`} description={`Clique em ${words.one} para ver as respostas ${words.its}.`}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => <ExamCard key={exam.id} exam={exam} selected={exam.id === selected.id} onSelect={() => setExamId(exam.id)} />)}
        </ul>
      </Section>
      {comparison.topics.length > 0 && <TopicGroups comparison={comparison} exams={exams} />}
      <Answers exam={selected} />
    </>
  )
}

function ExamCard({ exam, selected, onSelect }: { exam: StudentExam; selected: boolean; onSelect: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn('h-full w-full cursor-pointer space-y-2.5 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50', selected && 'ring-2 ring-inset ring-primary')}
      >
        <span className="block">
          <span className="block break-words font-semibold">{exam.title}</span>
          <span className="block text-[13px] text-muted-foreground">{formatDateBR(exam.date)}</span>
        </span>
        {exam.score ? (
          <>
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xl font-bold tabular-nums">{formatPercent(exam.score.percent)}</span>
              <LevelBadge level={exam.score.level} />
            </span>
            <PercentBar percent={exam.score.percent} className={getLevel(exam.score.level).bar} />
            <span className="block text-sm text-muted-foreground">{exam.score.correct} de {exam.score.total} acertos · nota {formatGrade(exam.score.grade)}</span>
          </>
        ) : <Badge variant="secondary">Ausente</Badge>}
      </button>
    </li>
  )
}

const COMPARED_GROUPS: TopicProgressGroup[] = ['relearn', 'regressed', 'recovered', 'mastered']
const SINGLE_GROUPS: TopicProgressGroup[] = ['wrong', 'correct']

function TopicGroups({ comparison, exams }: { comparison: StudentExamHistory['comparison']; exams: StudentExam[] }) {
  const [first, last] = comparison.examIds.map((id) => exams.find((exam) => exam.id === id)?.title)
  const isCompared = comparison.examIds.length === 2
  const topicsOf = (group: TopicProgressGroup) => comparison.topics.filter((topic) => topic.group === group)
  const notCompared = topicsOf('not_compared')
  return (
    <Section
      title="Conteúdos: o que absorveu e o que falta"
      description={[
        isCompared ? `Compara os dois últimos simulados feitos: ${first} e ${last}.` : 'Ainda não há dois simulados feitos para comparar.',
        comparison.singleQuestionPerTopic && (isCompared ? 'Cada simulado tem uma questão por assunto.' : 'O simulado tem uma questão por assunto.'),
      ].filter(Boolean).join(' ')}
    >
      <div className={cn('grid gap-3 sm:grid-cols-2', isCompared && 'lg:grid-cols-4')}>
        {(isCompared ? COMPARED_GROUPS : SINGLE_GROUPS).map((group) => <TopicGroup key={group} group={group} topics={topicsOf(group)} />)}
      </div>
      {notCompared.length > 0 && <TopicGroup group="not_compared" topics={notCompared} />}
    </Section>
  )
}

function TopicGroup({ group, topics }: { group: TopicProgressGroup; topics: StudentExamHistory['comparison']['topics'] }) {
  const { label, hint, soft } = TOPIC_GROUPS[group]
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <div className={cn('px-3 py-2.5', soft)}>
        <h3 className="flex items-center justify-between gap-2 font-semibold">{label}<span className="tabular-nums">{topics.length}</span></h3>
        <p className="text-[13px]">{hint}</p>
      </div>
      {topics.length === 0
        ? <p className="p-3 text-sm text-muted-foreground">Nenhum assunto.</p>
        : <ul className="space-y-1.5 p-3 text-sm">{topics.map((topic) => <li key={topic.topicId} className="break-words">{shortTopic(topic)}</li>)}</ul>}
    </div>
  )
}

function Answers({ exam }: { exam: StudentExam }) {
  const answers = new Map(exam.answers.map((answer) => [answer.examQuestionId, answer]))
  return (
    <Section title={`Respostas em ${exam.title}`}>
      {!exam.score ? (
        <p className="text-sm text-muted-foreground">O aluno faltou {getKind(exam.kind).to}.</p>
      ) : (
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-6 gap-y-3">
          {exam.questions.map((question) => {
            const description = describeAnswer(answers.get(question.id), question.correctIndex)
            return (
              <li key={question.id} className="flex items-start gap-3 text-sm">
                <AnswerCell answer={answers.get(question.id)} correctIndex={question.correctIndex} label={description} />
                <span className="min-w-0">
                  <span className="block break-words font-medium">{question.number}. {shortTopic(question)}</span>
                  <span className="block text-[13px] text-muted-foreground">{description}</span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Section>
  )
}
