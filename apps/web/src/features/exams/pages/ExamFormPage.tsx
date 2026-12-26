import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ChartNoAxesColumn, Library, Plus, X } from 'lucide-react'
import type { Exam } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Checkbox } from '../../../components/ui/checkbox'
import { DateInput } from '../../../components/ui/date-input'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { cn } from '../../../lib/utils'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { NewTopicDialog } from '../../questions/components/NewTopicDialog'
import { useTopics, useTopicSeries } from '../../questions/hooks/useQuestions'
import { alternativeLetter, topicLabel } from '../../questions/labels'
import { BankQuestionsDialog } from '../components/BankQuestionsDialog'
import { useExam, useExamOptions, useSaveExam } from '../hooks/useExams'

const MAX_QUESTIONS = 100
const ALTERNATIVE_COUNTS = [2, 3, 4, 5]

interface QuestionRow {
  key: string
  id?: string
  topicId: string
  alternativeCount: number
  correctIndex: number | null
  questionId: string | null
  statement: string | null
}

export function ExamFormPage() {
  const { id } = useParams()
  const { data: exam, isLoading } = useExam(id)

  if (id && isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (id && !exam?.canEdit) {
    return (
      <div className="space-y-4">
        <PageHead title="Editar prova" backTo="/exams" />
        <EmptyState icon={ChartNoAxesColumn} title="Prova não disponível para edição" description="Só quem criou a prova ou o gestor pode editá-la." />
      </div>
    )
  }
  return <ExamForm key={id ?? 'new'} exam={exam} />
}

function ExamForm({ exam }: { exam?: Exam }) {
  const navigate = useNavigate()
  const locked = exam?.hasAnswers ?? false
  const [title, setTitle] = useState(exam?.title ?? '')
  const [subjectId, setSubjectId] = useState(exam?.subjectId ?? '')
  const [serieId, setSerieId] = useState(exam?.serieId ?? '')
  const [date, setDate] = useState(exam?.date ?? '')
  const [levels, setLevels] = useState({
    criticalMin: String(exam?.criticalMin ?? 25),
    intermediateMin: String(exam?.intermediateMin ?? 50),
    adequateMin: String(exam?.adequateMin ?? 75),
  })
  const [classIds, setClassIds] = useState(exam?.classes.map((item) => item.id) ?? [])
  const [rows, setRows] = useState<QuestionRow[]>(exam?.questions.map((question) => ({ ...question, key: question.id })) ?? [])
  const [addCount, setAddCount] = useState('10')
  const [addAlternatives, setAddAlternatives] = useState(4)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [pickingQuestions, setPickingQuestions] = useState(false)
  const [dirty, setDirty] = useState(false)

  const { subjects, getClasses } = useExamOptions()
  const { data: series = [] } = useTopicSeries()
  const { data: topics = [] } = useTopics(subjectId)
  const saveMutation = useSaveExam(exam?.id, () => navigate('/exams'))
  useUnsavedChanges(dirty && !saveMutation.isSuccess)

  // Turmas já incluídas continuam na lista mesmo que a pessoa não lecione nelas.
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
  const withoutKey = rows.flatMap((row, index) => (row.correctIndex === null ? [index + 1] : []))
  const pending = [
    title.trim().length < 2 && 'o título',
    !subjectId && 'a disciplina',
    !date && 'a data',
    classIds.length === 0 && 'ao menos uma turma',
    rows.length === 0 && 'as questões',
    withoutTopic.length > 0 && `o assunto (${describeQuestions(withoutTopic)})`,
    withoutKey.length > 0 && `o gabarito (${describeQuestions(withoutKey)})`,
    !validLevels && 'os níveis em ordem crescente, de 1 a 100',
  ].filter(Boolean)

  function changeSubject(value: string) {
    if (value === subjectId) return
    setSubjectId(value)
    setClassIds([])
    // Questões do banco e assuntos pertencem à disciplina anterior.
    setRows((current) => current.filter((row) => !row.questionId).map((row) => ({ ...row, topicId: '' })))
    setDirty(true)
  }

  function updateRow(key: string, change: Partial<QuestionRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)))
    setDirty(true)
  }

  function addRows(added: Omit<QuestionRow, 'key'>[]) {
    setRows((current) => [...current, ...added.map((row) => ({ ...row, key: crypto.randomUUID() }))].slice(0, MAX_QUESTIONS))
    setDirty(true)
  }

  function addBlankRows() {
    const amount = Math.min(MAX_QUESTIONS, Math.max(1, Math.floor(Number(addCount)) || 1))
    addRows(Array.from({ length: amount }, () => ({
      topicId: '', alternativeCount: addAlternatives, correctIndex: null, questionId: null, statement: null,
    })))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0) return
    saveMutation.mutate({
      title: title.trim(),
      subjectId,
      serieId: serieId || null,
      date,
      criticalMin,
      intermediateMin,
      adequateMin,
      classIds,
      questions: rows.map(({ id, topicId, alternativeCount, correctIndex, questionId }) => ({
        ...(id && { id }), topicId, alternativeCount, correctIndex: correctIndex ?? 0, questionId,
      })),
    })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHead title={exam ? 'Editar prova' : 'Nova prova'} subtitle="Informe os dados da prova, as turmas e o gabarito com o assunto de cada questão." />

      {locked && (
        <p className="rounded-xl border bg-accent p-4 text-sm">
          Esta prova já tem respostas lançadas. Você pode corrigir título, data, série, níveis, gabarito e assunto das questões, e os resultados são recalculados na hora.
        </p>
      )}

      <form onSubmit={handleSubmit} onChange={() => setDirty(true)} className="space-y-4">
        <Card className="overflow-visible">
          <CardHeader><CardTitle>Dados da prova</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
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
              <Label htmlFor="exam-date">Data da prova</Label>
              <DateInput id="exam-date" value={date} onValueChange={(value) => { setDate(value); setDirty(true) }} />
            </div>
            <FilterSelect
              id="exam-serie"
              label="Série (opcional)"
              allLabel="Sem série definida"
              value={serieId}
              options={series.map((serie) => ({ value: serie.id, label: `${serie.name} · ${serie.educationLevelName}` }))}
              onChange={(value) => { setSerieId(value); setDirty(true) }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Turmas</CardTitle>
            <CardDescription>Escolha as turmas que fizeram a prova.</CardDescription>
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
                      <span className="min-w-0 break-words">{item.name}{hasAnswers && <span className="text-muted-foreground"> · com respostas</span>}</span>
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
            <CardDescription>Marque a letra correta e o assunto de cada questão. O enunciado só aparece nas questões que vêm do banco.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!subjectId ? (
              <p className="text-sm text-muted-foreground">Escolha a disciplina para incluir as questões.</p>
            ) : (
              <>
                {!locked && (
                  <div className="flex flex-wrap items-end gap-3 rounded-lg bg-muted p-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="exam-add-count">Quantidade</Label>
                      <Input id="exam-add-count" type="number" min={1} max={MAX_QUESTIONS} value={addCount} onChange={(event) => setAddCount(event.target.value)} className="w-24" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="exam-add-alternatives">Alternativas</Label>
                      <Select value={addAlternatives} onValueChange={(value) => setAddAlternatives(value ?? 4)} items={ALTERNATIVE_COUNTS.map((value) => ({ value, label: String(value) }))}>
                        <SelectTrigger id="exam-add-alternatives" className="w-24"><SelectValue /></SelectTrigger>
                        <SelectContent>{ALTERNATIVE_COUNTS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <Button type="button" variant="outline" disabled={rows.length >= MAX_QUESTIONS} onClick={addBlankRows}><Plus />Adicionar questões</Button>
                    <Button type="button" variant="outline" disabled={rows.length >= MAX_QUESTIONS} onClick={() => setPickingQuestions(true)}><Library />Escolher do banco</Button>
                  </div>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={() => setCreatingTopic(true)}><Plus />Criar assunto</Button>

                <ol className="divide-y rounded-lg border">
                  {rows.map((row, index) => (
                    <li key={row.key} className="relative flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                      <span className="w-8 shrink-0 text-sm font-semibold">{index + 1}.</span>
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
                      <div className="min-w-48 flex-1">
                        <Select
                          value={row.topicId || null}
                          onValueChange={(value) => updateRow(row.key, { topicId: value ?? '' })}
                          items={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
                          disabled={topics.length === 0}
                        >
                          <SelectTrigger aria-label={`Assunto da questão ${index + 1}`} className={cn('w-full', !row.topicId && 'border-dashed')}>
                            <SelectValue placeholder={topics.length === 0 ? 'Nenhum assunto cadastrado' : 'Escolha o assunto'} />
                          </SelectTrigger>
                          <SelectContent>
                            {topics.map((topic) => <SelectItem key={topic.id} value={topic.id}>{topicLabel(topic)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      {!locked && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remover questão ${index + 1}`}
                          onClick={() => { setRows(rows.filter((item) => item.key !== row.key)); setDirty(true) }}
                        >
                          <X />
                        </Button>
                      )}
                      {row.statement && <p className="line-clamp-2 w-full break-words pl-12 text-xs text-muted-foreground">{row.statement}</p>}
                    </li>
                  ))}
                  {rows.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nenhuma questão incluída.</li>}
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
          <Button type="button" variant="outline" onClick={() => navigate('/exams')}>Cancelar</Button>
          <Button type="submit" disabled={saveMutation.isPending || pending.length > 0}>{saveMutation.isPending ? 'Salvando…' : 'Salvar prova'}</Button>
        </div>
      </form>

      {creatingTopic && (
        <NewTopicDialog
          subjectId={subjectId}
          subjectName={subjectOptions.find((subject) => subject.id === subjectId)?.name ?? 'esta disciplina'}
          onClose={() => setCreatingTopic(false)}
          onCreated={() => setCreatingTopic(false)}
        />
      )}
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
            })))
            setPickingQuestions(false)
          }}
        />
      )}
    </div>
  )
}

function describeQuestions(numbers: number[]) {
  if (numbers.length === 1) return `questão ${numbers[0]}`
  return numbers.length <= 5 ? `questões ${numbers.join(', ')}` : `${numbers.length} questões`
}
