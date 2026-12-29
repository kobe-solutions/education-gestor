import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Library, Plus, X } from 'lucide-react'
import type { Exam, ExamKind, Question, QuestionDifficulty } from '@education-gestor/types'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Checkbox } from '../../../components/ui/checkbox'
import { DateInput } from '../../../components/ui/date-input'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { cn } from '../../../lib/utils'
import { useAuth } from '../../../contexts/AuthContext'
import { DifficultyBadge } from '../../questions/components/DifficultyBadge'
import { DifficultyField } from '../../questions/components/DifficultyField'
import { QuickQuestionDialog } from '../../questions/components/QuickQuestionDialog'
import { useTopics } from '../../questions/hooks/useQuestions'
import { alternativeLetter, describeQuestionCounts, topicLabel } from '../../questions/labels'
import { BankQuestionsDialog } from '../components/BankQuestionsDialog'
import { useExamOptions, useSaveExam } from '../hooks/useExams'
import { getKind, KIND_OPTIONS } from '../labels'

const MAX_QUESTIONS = 100
interface QuestionRow {
  key: string
  id?: string
  topicId: string
  alternativeCount: number
  correctIndex: number
  questionId: string | null
  statement: string | null
  statementImages: string[]
  alternatives: string[] | null
  alternativeImages: (string | null)[]
  explanation: string | null
  difficulty: QuestionDifficulty | null
}

function kindFromSearch(value: string | null): ExamKind {
  return value === 'activity' ? 'activity' : 'mock_exam'
}

function originOf(row: QuestionRow) {
  if (row.questionId) return 'Do banco'
  if (row.statement) return 'Avulsa'
  return 'Só gabarito'
}

export function ExamFormPage() {
  const [params] = useSearchParams()
  const kind = kindFromSearch(params.get('kind'))
  const words = getKind(kind)
  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <PageHead title={words.create} subtitle={`Informe os dados ${words.of}, as turmas e as questões.`} />
      <ExamForm kind={kind} />
    </div>
  )
}

interface ExamFormProps {
  exam?: Exam
  kind?: ExamKind
  onSaved?: (exam: Exam) => void
}

/** Usado na avaliação nova e na aba Questões e gabarito. */
export function ExamForm({ exam, kind: initialKind, onSaved }: ExamFormProps) {
  const navigate = useNavigate()
  const locked = exam?.hasAnswers ?? false
  const [kind, setKind] = useState<ExamKind>(exam?.kind ?? initialKind ?? 'mock_exam')
  const [title, setTitle] = useState(exam?.title ?? '')
  const [subjectId, setSubjectId] = useState(exam?.subjectId ?? '')
  const [date, setDate] = useState(exam?.date ?? '')
  const [levels, setLevels] = useState({
    criticalMin: String(exam?.criticalMin ?? 25),
    intermediateMin: String(exam?.intermediateMin ?? 50),
    adequateMin: String(exam?.adequateMin ?? 75),
  })
  const [classIds, setClassIds] = useState(exam?.classes.map((item) => item.id) ?? [])
  const [rows, setRows] = useState<QuestionRow[]>(exam?.questions.map((question) => ({ ...question, key: question.id })) ?? [])
  const [pickingQuestions, setPickingQuestions] = useState(false)
  const [creatingQuestion, setCreatingQuestion] = useState(false)
  const [correctingKey, setCorrectingKey] = useState<string | null>(null)
  const [pendingSubject, setPendingSubject] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const words = getKind(kind)
  const { payload } = useAuth()
  const { subjects, getClasses } = useExamOptions()
  const { data: topics = [] } = useTopics(subjectId)
  const saveMutation = useSaveExam(exam?.id, (saved) => {
    if (exam) onSaved?.(saved)
    else navigate(`/activities/${saved.id}/edit`, { replace: true })
  })
  useUnsavedChanges(dirty && !saveMutation.isSuccess)

  const ownClasses = subjectId ? getClasses(subjectId) : []
  const keptClasses = exam && subjectId === exam.subjectId
    ? exam.classes.filter((item) => !ownClasses.some((own) => own.id === item.id))
    : []
  const classOptions = [...ownClasses, ...keptClasses]
  const subjectOptions = exam && !subjects.some((subject) => subject.id === exam.subjectId)
    ? [...subjects, { id: exam.subjectId, name: exam.subjectName }]
    : subjects

  const [criticalMin, intermediateMin, adequateMin] = [levels.criticalMin, levels.intermediateMin, levels.adequateMin].map(Number)
  const validLevels = [criticalMin, intermediateMin, adequateMin].every((value) => Number.isInteger(value) && value >= 1 && value <= 100)
    && criticalMin < intermediateMin && intermediateMin < adequateMin

  const withoutTopic = rows.flatMap((row, index) => (row.topicId ? [] : [index + 1]))
  const pending = [
    title.trim().length < 2 && 'o título',
    !subjectId && 'a disciplina',
    !date && 'a data',
    classIds.length === 0 && 'ao menos uma turma',
    rows.length === 0 && 'as questões',
    withoutTopic.length > 0 && `o assunto (${describeQuestions(withoutTopic)})`,
    !validLevels && 'os níveis em ordem crescente, de 1 a 100',
  ].filter(Boolean)

  function applySubject(value: string) {
    setSubjectId(value)
    setClassIds([])
    setRows((current) => current.filter((row) => !row.questionId).map((row) => ({ ...row, topicId: '' })))
    setDirty(true)
  }

  function changeSubject(value: string) {
    if (value === subjectId) return
    if (rows.length > 0) setPendingSubject(value)
    else applySubject(value)
  }

  function updateRow(key: string, change: Partial<QuestionRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)))
    setDirty(true)
  }

  function addRows(added: Omit<QuestionRow, 'key'>[]) {
    setRows((current) => [...current, ...added.map((row) => ({ ...row, key: crypto.randomUUID() }))].slice(0, MAX_QUESTIONS))
    setDirty(true)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0) return
    saveMutation.mutate({
      kind,
      title: title.trim(),
      subjectId,
      date,
      criticalMin,
      intermediateMin,
      adequateMin,
      classIds,
      questions: rows.map(({
        id, topicId, alternativeCount, correctIndex, questionId, statement, statementImages, alternatives, alternativeImages, explanation, difficulty,
      }) => ({
        ...(id && { id }),
        topicId,
        alternativeCount,
        correctIndex,
        questionId,
        // O texto do banco é copiado pela API; textos antigos são enviados para preservar o formulário.
        statement: questionId ? null : statement,
        statementImages: questionId ? null : statementImages,
        alternatives: questionId ? null : alternatives,
        alternativeImages: questionId ? null : alternativeImages,
        explanation: questionId ? null : explanation,
        difficulty,
      })),
    })
  }

  return (
    <>
      {locked && (
        <p className="rounded-xl border bg-accent p-4 text-sm">
          {words.this[0].toUpperCase() + words.this.slice(1)} já tem resultados. Corrigir uma letra aqui refaz notas, níveis e percentuais sem registrar de novo. Também dá para corrigir tipo, título, data, níveis, assuntos e dificuldade. O texto das questões não muda mais.
        </p>
      )}

      <form onSubmit={handleSubmit} onChange={() => setDirty(true)} className="space-y-5">
        <Card className="overflow-visible">
          <CardHeader><CardTitle>Dados {words.of}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="exam-kind">Tipo</Label>
              <Select
                value={kind}
                onValueChange={(value) => { if (value) { setKind(value); setDirty(true) } }}
                items={KIND_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              >
                <SelectTrigger id="exam-kind" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {KIND_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="exam-title">Título</Label>
              <Input id="exam-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="Ex.: Avaliação diagnóstica" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="exam-subject">Disciplina</Label>
              <Select
                value={subjectId || null}
                onValueChange={(value) => changeSubject(value ?? '')}
                items={subjectOptions.map((subject) => ({ value: subject.id, label: subject.name }))}
                disabled={locked}
              >
                <SelectTrigger id="exam-subject" className="w-full"><SelectValue placeholder="Escolha a disciplina" /></SelectTrigger>
                <SelectContent>
                  {subjectOptions.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exam-date">Data</Label>
              <DateInput id="exam-date" value={date} onValueChange={(value) => { setDate(value); setDirty(true) }} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Turmas</CardTitle>
            <CardDescription>Escolha as turmas que fizeram {words.the}.</CardDescription>
          </CardHeader>
          <CardContent>
            {!subjectId ? (
              <p className="text-sm text-muted-foreground">Escolha a disciplina para ver as turmas.</p>
            ) : classOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma turma disponível para esta disciplina.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {classOptions.map((item) => {
                  const hasAnswers = exam?.classes.some((current) => current.id === item.id && current.hasAnswers) ?? false
                  return (
                    <label key={item.id} className="flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                      <Checkbox
                        checked={classIds.includes(item.id)}
                        disabled={hasAnswers}
                        onCheckedChange={(checked) => {
                          setClassIds(checked ? [...classIds, item.id] : classIds.filter((classId) => classId !== item.id))
                          setDirty(true)
                        }}
                      />
                      <span className="min-w-0 break-words">{item.name}{hasAnswers && <span className="text-muted-foreground"> · com resultados</span>}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-visible">
          <CardHeader>
            <CardTitle>Questões e gabarito</CardTitle>
            <CardDescription>Escolha questões do banco ou crie uma nova. As alternativas e o gabarito vêm da questão cadastrada.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!subjectId ? (
              <p className="text-sm text-muted-foreground">Escolha a disciplina para incluir as questões.</p>
            ) : (
              <>
                {!locked && (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" disabled={rows.length >= MAX_QUESTIONS} onClick={() => setPickingQuestions(true)}><Library />Escolher do banco</Button>
                    {payload?.role === 'professor' && <Button type="button" variant="outline" disabled={rows.length >= MAX_QUESTIONS} onClick={() => setCreatingQuestion(true)}><Plus />Criar questão</Button>}
                  </div>
                )}
                {rows.length > 0 && (
                  <p className="text-sm text-muted-foreground">{describeExamDifficulties(rows)}</p>
                )}
                <ol className="space-y-3">
                  {rows.map((row, index) => (
                    <li key={row.key} className="space-y-2.5 rounded-lg border p-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-2.5">
                        <span className="w-7 shrink-0 text-sm font-semibold">{index + 1}.</span>
                        <Badge variant="outline">{originOf(row)}</Badge>
                        <fieldset className="flex shrink-0 gap-1">
                          <legend className="sr-only">Gabarito da questão {index + 1}</legend>
                          {Array.from({ length: row.alternativeCount }, (_, option) => (
                            <Button
                              key={option}
                              type="button"
                              size="icon-sm"
                              variant={row.correctIndex === option ? 'default' : 'outline'}
                              aria-pressed={row.correctIndex === option}
                              aria-label={`Questão ${index + 1}: letra ${alternativeLetter(option)} é a correta`}
                              onClick={() => updateRow(row.key, { correctIndex: option })}
                            >
                              {alternativeLetter(option)}
                            </Button>
                          ))}
                        </fieldset>
                        <Badge variant="secondary">Gabarito: {alternativeLetter(row.correctIndex)}</Badge>
                        {!locked && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="ml-auto"
                            aria-label={`Remover questão ${index + 1}`}
                            onClick={() => { setRows(rows.filter((item) => item.key !== row.key)); setDirty(true) }}
                          >
                            <X />
                          </Button>
                        )}
                      </div>
                      <p className="break-words text-sm">{row.statement ?? 'Sem enunciado'}</p>
                      {(() => {
                        const openFields = !row.topicId || correctingKey === row.key
                        const topic = topics.find((item) => item.id === row.topicId)
                        if (!openFields) {
                          return (
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm">{topic ? topicLabel(topic) : 'Assunto'}</p>
                              <DifficultyBadge difficulty={row.difficulty} />
                              <Button type="button" variant="ghost" size="sm" onClick={() => setCorrectingKey(row.key)}>Corrigir</Button>
                            </div>
                          )
                        }
                        return (
                          <div className="space-y-2">
                            {row.questionId && <p className="text-sm text-muted-foreground">Muda só nesta avaliação. O banco continua igual.</p>}
                            <Select
                              value={row.topicId || null}
                              onValueChange={(value) => updateRow(row.key, { topicId: value ?? '' })}
                              items={topics.map((item) => ({ value: item.id, label: topicLabel(item) }))}
                              disabled={topics.length === 0}
                            >
                              <SelectTrigger aria-label={`Assunto da questão ${index + 1}`} className={cn('w-full', !row.topicId && 'border-dashed')}>
                                <SelectValue placeholder={topics.length === 0 ? 'Nenhum assunto cadastrado' : 'Escolha o assunto'} />
                              </SelectTrigger>
                              <SelectContent>
                                {topics.map((item) => <SelectItem key={item.id} value={item.id}>{topicLabel(item)}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            <DifficultyField
                              value={row.difficulty}
                              optional={!row.questionId}
                              onChange={(value) => updateRow(row.key, { difficulty: value })}
                            />
                          </div>
                        )
                      })()}
                    </li>
                  ))}
                  {rows.length === 0 && <li className="text-sm text-muted-foreground">Nenhuma questão incluída.</li>}
                </ol>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Níveis</CardTitle>
            <CardDescription>Percentual mínimo de acertos de cada nível. Abaixo do Crítico, o aluno fica em Muito crítico.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {([['criticalMin', 'Crítico'], ['intermediateMin', 'Intermediário'], ['adequateMin', 'Adequado']] as const).map(([field, label]) => (
              <div key={field} className="space-y-1.5">
                <Label htmlFor={`exam-${field}`}>{label}, a partir de (%)</Label>
                <Input id={`exam-${field}`} type="number" min={1} max={100} value={levels[field]} onChange={(event) => setLevels({ ...levels, [field]: event.target.value })} />
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {pending.length > 0 && <p className="text-sm text-muted-foreground">Falta preencher: {pending.join(', ')}.</p>}
          <Button type="button" variant="outline" data-leaves-page onClick={() => navigate('/activities')}>Cancelar</Button>
          <Button type="submit" disabled={saveMutation.isPending || pending.length > 0}>{saveMutation.isPending ? 'Salvando…' : `Salvar ${words.name}`}</Button>
        </div>
      </form>

      <ConfirmDialog
        open={pendingSubject !== null}
        title="Trocar a disciplina?"
        description="As questões do banco saem da lista. As outras ficam, mas sem assunto."
        confirmLabel="Trocar"
        onCancel={() => setPendingSubject(null)}
        onConfirm={() => {
          if (pendingSubject !== null) applySubject(pendingSubject)
          setPendingSubject(null)
        }}
      />

      {pickingQuestions && (
        <BankQuestionsDialog
          subjectId={subjectId}
          usedIds={rows.flatMap((row) => (row.questionId ? [row.questionId] : []))}
          onClose={() => setPickingQuestions(false)}
          onAdd={(questions) => {
            addRows(questions.map((question) => ({
              topicId: question.topicId,
              alternativeCount: question.alternatives.length,
              correctIndex: question.correctIndex,
              questionId: question.id,
              statement: question.statement,
              statementImages: question.statementImages ?? [],
              alternatives: question.alternatives,
              alternativeImages: question.alternativeImages ?? [],
              explanation: question.explanation,
              difficulty: question.difficulty,
            })))
            setPickingQuestions(false)
          }}
        />
      )}
      {creatingQuestion && (
        <QuickQuestionDialog
          subjectId={subjectId}
          subjectName={subjectOptions.find((subject) => subject.id === subjectId)?.name ?? 'esta disciplina'}
          onClose={() => setCreatingQuestion(false)}
          onCreated={(question: Question) => {
            addRows([{
              topicId: question.topicId,
              alternativeCount: question.alternatives.length,
              correctIndex: question.correctIndex,
              questionId: question.id,
              statement: question.statement,
              statementImages: question.statementImages,
              alternatives: question.alternatives,
              alternativeImages: question.alternativeImages,
              explanation: question.explanation,
              difficulty: question.difficulty,
            }])
            setCreatingQuestion(false)
          }}
        />
      )}
    </>
  )
}

function describeExamDifficulties(rows: { difficulty: QuestionDifficulty | null }[]) {
  const counts = { easy: 0, medium: 0, hard: 0, unset: 0 }
  for (const row of rows) counts[row.difficulty ?? 'unset'] += 1
  return describeQuestionCounts(counts)
}

function describeQuestions(numbers: number[]) {
  if (numbers.length === 1) return `questão ${numbers[0]}`
  return numbers.length <= 5 ? `questões ${numbers.join(', ')}` : `${numbers.length} questões`
}
