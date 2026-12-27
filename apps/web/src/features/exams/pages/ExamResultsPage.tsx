import { useState } from 'react'
import { Link } from 'react-router'
import type { Exam, ExamLevel, ExamResults, ExamStudentResult } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { DifficultyBadge } from '../../questions/components/DifficultyBadge'
import { alternativeLetter, difficultyLabel } from '../../questions/labels'
import { LevelBadge } from '../components/LevelBadge'
import { LevelBar } from '../components/LevelBar'
import { PercentBar } from '../components/PercentBar'
import { Section } from '../components/Section'
import {
  countOf,
  describeChange,
  formatGrade,
  formatPercent,
  getLevel,
  getLevelRange,
  getKind,
  getOutcome,
  LEVELS,
  shortTopic,
} from '../labels'
import { useClassResults } from './ExamLayout'

const TOPIC_LIMIT = 10

export function ExamResultsPage() {
  const { exam, classId, results, fallback } = useClassResults()
  if (!results) return fallback
  return <Results key={`${exam.id}-${classId}`} exam={exam} results={results} />
}

function Results({ exam, results }: { exam: Exam; results: ExamResults }) {
  const [level, setLevel] = useState<ExamLevel | null>(null)
  // Começa pelo assunto mais fraco, que é o primeiro da lista.
  const [questionId, setQuestionId] = useState(() => results.questions.find((question) => question.topicId === results.topics[0]?.topicId)?.id)
  const question = results.questions.find((item) => item.id === questionId) ?? results.questions[0]

  return (
    <>
      <Summary exam={exam} results={results} />
      <Levels exam={exam} results={results} selected={level} onSelect={(value) => setLevel(value === level ? null : value)} />
      <Difficulties results={results} />
      <div className="grid items-start gap-5 min-[900px]:grid-cols-5">
        <Topics
          results={results}
          selectedId={question.topicId}
          onSelect={(topicId) => setQuestionId(results.questions.find((item) => item.topicId === topicId)?.id)}
        />
        <QuestionDetail examId={exam.id} results={results} question={question} onSelect={setQuestionId} />
      </div>
      <Students examId={exam.id} results={results} level={level} onClear={() => setLevel(null)} />
    </>
  )
}

function Summary({ exam, results: { summary, topics, history } }: { exam: Exam; results: ExamResults }) {
  const { belowHalf } = summary
  const previous = history[history.length - 2]
  const words = getKind(exam.kind)
  const numbers = [
    [formatPercent(summary.averagePercent), 'de acerto'],
    [formatGrade(summary.averageGrade), 'nota média'],
    [summary.present, summary.present === 1 ? `fez ${words.the}` : `fizeram ${words.the}`],
    [summary.absent, summary.absent === 1 ? 'ausente' : 'ausentes'],
  ]
  return (
    <section aria-label="Resumo" className="grid items-center gap-5 rounded-xl border bg-card p-4 sm:px-[22px] sm:py-5 min-[900px]:grid-cols-2">
      <div className="space-y-1.5">
        <p className="text-xl font-bold leading-snug">
          {belowHalf === 0 ? 'Nenhum aluno acertou' : countOf(belowHalf, 'aluno acertou', 'alunos acertaram')} menos da metade {words.of}
        </p>
        <p className="text-sm text-muted-foreground">
          {topics.length > 1 && `O assunto mais difícil foi ${shortTopic(topics[0])}. `}
          {previous && `${words.inPrevious}, a turma teve ${formatPercent(previous.percent)} de acerto.`}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {numbers.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

interface LevelsProps {
  exam: Exam
  results: ExamResults
  selected: ExamLevel | null
  onSelect: (level: ExamLevel) => void
}

function Levels({ exam, results: { summary, history }, selected, onSelect }: LevelsProps) {
  return (
    <Section title={`Alunos por nível, ${getKind(exam.kind).each}`} description="Clique em um nível para ver só os alunos dele na lista abaixo.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LEVELS.map((level) => (
          <button
            key={level.value}
            type="button"
            aria-pressed={selected === level.value}
            onClick={() => onSelect(level.value)}
            className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50', selected === level.value && ['ring-2 ring-inset', level.ring])}
          >
            <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-md text-xl font-bold tabular-nums', level.soft)}>{summary.levels[level.value]}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{level.label}</span>
              <span className="block text-[13px] text-muted-foreground">{getLevelRange(level.value, exam)}</span>
            </span>
          </button>
        ))}
      </div>
      <ol className="space-y-3">
        {history.map((item) => (
          <li key={item.id} className={cn('grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,14rem)_1fr]', item.id === exam.id && 'font-semibold')}>
            <span className="min-w-0 text-sm">
              <span className="block truncate" title={item.title}>{item.title}</span>
              <span className="block text-[13px] font-normal text-muted-foreground">{formatDateBR(item.date)}{item.id === exam.id && ` · ${getKind(exam.kind).this}`}</span>
            </span>
            <span className="flex items-center gap-3">
              <LevelBar levels={item.levels} />
              <span className="w-12 shrink-0 text-right tabular-nums">{formatPercent(item.percent)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Difficulties({ results: { difficulties } }: { results: ExamResults }) {
  if (!difficulties.some((item) => item.difficulty !== null)) return null
  return (
    <Section title="Acerto por dificuldade" description="Classificação feita pelo professor.">
      <ul className="space-y-3">
        {difficulties.map((item) => (
          <li key={item.difficulty ?? 'unset'} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,8rem)_auto_1fr_auto]">
            <span className="text-sm font-medium">{difficultyLabel(item.difficulty)}</span>
            <span className="text-sm text-muted-foreground">{countOf(item.questionCount, 'questão', 'questões')}</span>
            <PercentBar percent={item.percent} />
            <span className="w-12 text-right font-semibold tabular-nums">{formatPercent(item.percent)}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Topics({ results: { topics }, selectedId, onSelect }: { results: ExamResults; selectedId: string; onSelect: (topicId: string) => void }) {
  const [showAll, setShowAll] = useState(false)
  return (
    <Section title="Assuntos, do mais fraco ao mais forte" description="Clique em um assunto para ver quem não acertou." className="min-[900px]:col-span-3">
      <ul className="space-y-1">
        {(showAll ? topics : topics.slice(0, TOPIC_LIMIT)).map((topic) => (
          <li key={topic.topicId}>
            <button
              type="button"
              aria-pressed={topic.topicId === selectedId}
              onClick={() => onSelect(topic.topicId)}
              className={cn(
                'grid min-h-11 w-full cursor-pointer items-center gap-x-4 gap-y-1.5 rounded-lg px-3 py-2 text-left text-sm transition-colors sm:grid-cols-2',
                topic.topicId === selectedId ? 'bg-accent font-semibold text-accent-foreground' : 'hover:bg-muted/60',
              )}
            >
              <span className="min-w-0 break-words">{shortTopic(topic)}</span>
              <span className="flex items-center gap-3">
                <PercentBar percent={topic.percent} />
                <span className="w-11 shrink-0 text-right font-semibold tabular-nums">{formatPercent(topic.percent)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {topics.length > TOPIC_LIMIT && (
        <Button variant="outline" onClick={() => setShowAll(!showAll)}>{showAll ? `Mostrar só ${TOPIC_LIMIT}` : `Ver todos (${topics.length})`}</Button>
      )}
    </Section>
  )
}

interface QuestionDetailProps {
  examId: string
  results: ExamResults
  question: ExamResults['questions'][number]
  onSelect: (questionId: string) => void
}

function QuestionDetail({ examId, results, question, onSelect }: QuestionDetailProps) {
  const siblings = results.questions.filter((item) => item.topicId === question.topicId)
  const present = results.students.filter((student) => student.score)
  const missed = present.filter((student) =>
    getOutcome(student.answers.find((answer) => answer.examQuestionId === question.id), question.correctIndex) !== 'correct')

  const topMistake = Math.max(...question.optionCounts.filter((_, index) => index !== question.correctIndex))
  // Com empate, cita todas as letras em vez de escolher uma.
  const mistakes = question.optionCounts.flatMap((count, index) => (index !== question.correctIndex && count === topMistake ? [alternativeLetter(index)] : []))
  const bars = [
    ...question.optionCounts.map((count, index) => ({
      label: alternativeLetter(index), correct: index === question.correctIndex, count,
    })),
    ...(question.blank > 0 ? [{ label: 'Em branco', correct: false, count: question.blank }] : []),
    ...(question.invalid > 0 ? [{ label: 'Anulada', correct: false, count: question.invalid }] : []),
  ]

  return (
    <Section
      title={`Questão ${question.number}${question.topicCode ? ` · ${question.topicCode}` : ''}`}
      description={question.topicName}
      className="min-[900px]:col-span-2"
    >
      <DifficultyBadge difficulty={question.difficulty} />
      {siblings.length > 1 && (
        <div role="group" aria-label="Questões deste assunto" className="flex flex-wrap gap-1.5">
          {siblings.map((item) => (
            <Button key={item.id} variant={item.id === question.id ? 'default' : 'outline'} aria-pressed={item.id === question.id} aria-label={`Questão ${item.number}`} className="min-w-11" onClick={() => onSelect(item.id)}>{item.number}</Button>
          ))}
        </div>
      )}
      <p className="text-sm">
        {missed.length === 0 ? 'Todos os alunos acertaram.' : `${countOf(missed.length, 'aluno não acertou', 'alunos não acertaram')}.`}
        {topMistake >= 2 && (mistakes.length === 1
          ? ` O erro mais comum foi a letra ${mistakes[0]}, marcada por ${topMistake}.`
          : ` Os erros mais comuns foram as letras ${mistakes.slice(0, -1).join(', ')} e ${mistakes[mistakes.length - 1]}, marcadas por ${topMistake} alunos cada.`)}
      </p>
      <ul className="space-y-2.5">
        {bars.map((bar) => (
          <li key={bar.label} className="space-y-1 text-sm">
            <span className={cn('flex justify-between gap-3', bar.correct && 'font-semibold')}>
              <span>{bar.label}{bar.correct && ' (correta)'}</span>
              <span className="tabular-nums">{countOf(bar.count, 'aluno', 'alunos')}</span>
            </span>
            <PercentBar percent={(bar.count / present.length) * 100} className={bar.correct ? undefined : 'bg-muted-foreground/60'} />
          </li>
        ))}
      </ul>
      {missed.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Quem não acertou</h3>
          <ul className="flex flex-wrap gap-1.5">
            {missed.map((student) => (
              <li key={student.studentId} className="max-w-full">
                <Link to={studentPath(student, examId)} className="inline-flex min-h-8 max-w-full items-center rounded-md border px-2.5 text-sm text-primary hover:bg-accent"><span className="truncate">{student.studentName}</span></Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

function studentPath(student: { studentId: string }, examId: string) {
  return `/exams/students/${student.studentId}?examId=${examId}`
}

function Students({ examId, results, level, onClear }: { examId: string; results: ExamResults; level: ExamLevel | null; onClear: () => void }) {
  const rows = results.students
    .flatMap((student) => (student.score && (!level || student.score.level === level) ? [{ ...student, score: student.score }] : []))
    .sort((a, b) => a.score.correct - b.score.correct || a.studentName.localeCompare(b.studentName, 'pt-BR'))
  return (
    <Section
      title={level ? `Alunos no nível ${getLevel(level).label.toLowerCase()} (${rows.length})` : 'Alunos'}
      description="Do menor para o maior número de acertos."
      actions={level && <Button variant="outline" onClick={onClear}>Mostrar todos</Button>}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum aluno neste nível.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {['Aluno', 'Acertos', 'Nota', 'Nível', 'Brancos', 'Desde a anterior'].map((label) => <TableHead key={label} scope="col">{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((student) => (
              <TableRow key={student.studentId}>
                <TableCell><Link to={studentPath(student, examId)} className="font-medium text-primary underline-offset-4 hover:underline">{student.studentName}</Link></TableCell>
                <TableCell className="tabular-nums">{student.score.correct} de {student.score.total}</TableCell>
                <TableCell className="font-semibold tabular-nums">{formatGrade(student.score.grade)}</TableCell>
                <TableCell><LevelBadge level={student.score.level} /></TableCell>
                <TableCell className="tabular-nums">{student.score.blank}</TableCell>
                <TableCell className="tabular-nums">{describeChange(student.score, student.previous)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Footnote results={results} />
    </Section>
  )
}

function Footnote({ results: { summary, students } }: { results: ExamResults }) {
  const absent = students.filter((student: ExamStudentResult) => student.status === 'absent').map((student) => student.studentName)
  const outside = [
    absent.length > 0 && `${countOf(absent.length, 'ausente', 'ausentes')} (${absent.join(', ')})`,
    summary.pending > 0 && `${countOf(summary.pending, 'aluno', 'alunos')} sem resultados registrados`,
  ].filter(Boolean)
  return (
    <p className="text-sm text-muted-foreground">
      {outside.length > 0 && `Fora das médias: ${outside.join(' e ')}. `}
      Questões em branco e anuladas contam como erro. A nota é arredondada para o 0,5 mais próximo.
    </p>
  )
}
