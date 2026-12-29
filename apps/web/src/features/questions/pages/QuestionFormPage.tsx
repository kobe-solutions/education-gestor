import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Library, Plus } from 'lucide-react'
import type { Question, QuestionDifficulty } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { Switch } from '../../../components/ui/switch'
import { useAuth } from '../../../contexts/AuthContext'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { useTeacherDashboard } from '../../teacher-dashboard/hooks/useTeacherDashboard'
import { DifficultyField } from '../components/DifficultyField'
import { NewTopicDialog } from '../components/NewTopicDialog'
import { emptyAlternativeImages, QuestionFields, questionDraftPending, type QuestionDraft } from '../components/QuestionFields'
import { useQuestion, useSaveQuestion, useTopics } from '../hooks/useQuestions'
import { topicLabel } from '../labels'

export function QuestionFormPage() {
  const { id } = useParams()
  const { payload } = useAuth()
  const { data: question, isLoading } = useQuestion(id)

  if (id && isLoading) return <Skeleton className="h-96 w-full rounded-xl" />
  if (id && (!question || question.authorId !== payload?.userId)) {
    return (
      <div className="space-y-4">
        <PageHead title="Editar questão" backTo="/questions" />
        <EmptyState icon={Library} title="Questão não disponível para edição" description="Só quem criou a questão pode editá-la." />
      </div>
    )
  }
  return <QuestionForm key={id ?? 'new'} question={question} />
}

function QuestionForm({ question }: { question?: Question }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [subjectId, setSubjectId] = useState(question?.subjectId ?? params.get('subjectId') ?? '')
  const [topicId, setTopicId] = useState(question?.topicId ?? params.get('topicId') ?? '')
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | null>(question?.difficulty ?? null)
  const initialAlternatives = question?.alternatives ?? ['', '', '', '']
  const [draft, setDraft] = useState<QuestionDraft>({
    statement: question?.statement ?? '',
    statementImages: question?.statementImages ?? [],
    alternatives: initialAlternatives,
    alternativeImages: question?.alternativeImages ?? emptyAlternativeImages(initialAlternatives.length),
    correctIndex: question?.correctIndex ?? null,
    explanation: question?.explanation ?? '',
  })
  const [shared, setShared] = useState(question?.shared ?? false)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [savedAgain, setSavedAgain] = useState(false)
  const keepGoing = useRef(false)

  const { data: subjects = [] } = useSubjects()
  const { data: teacherDashboard } = useTeacherDashboard()
  const { data: topics = [] } = useTopics(subjectId)
  const taughtSubjectIds = new Set(teacherDashboard?.classes?.flatMap((item) => item.subjects.map((subject) => subject.id)) ?? [])
  const availableSubjects = subjects.filter((subject) => taughtSubjectIds.has(subject.id) || subject.id === question?.subjectId)
  const saveMutation = useSaveQuestion(question?.id, () => {
    setDirty(false)
    if (!question && keepGoing.current) {
      setDraft((current) => ({
        statement: '',
        statementImages: [],
        alternatives: current.alternatives.map(() => ''),
        alternativeImages: emptyAlternativeImages(current.alternatives.length),
        correctIndex: null,
        explanation: '',
      }))
      setSavedAgain(true)
      keepGoing.current = false
      return
    }
    navigate('/questions')
  })
  useUnsavedChanges(dirty && !saveMutation.isSuccess)

  useEffect(() => {
    if (savedAgain) document.getElementById('question-statement')?.focus()
  }, [savedAgain])

  const pending = [!topicId && 'o assunto', !difficulty && 'a dificuldade', ...questionDraftPending(draft)].filter((item): item is string => !!item)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0 || draft.correctIndex === null || !difficulty) return
    setSavedAgain(false)
    saveMutation.mutate({
      topicId,
      statement: draft.statement.trim(),
      statementImages: draft.statementImages,
      alternatives: draft.alternatives.map((alternative) => alternative.trim()),
      alternativeImages: draft.alternativeImages,
      correctIndex: draft.correctIndex,
      explanation: draft.explanation.trim() || null,
      difficulty,
      shared,
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title={question ? 'Editar questão' : 'Nova questão'} subtitle="Questão de múltipla escolha com uma alternativa correta." />

      <form onSubmit={handleSubmit} onChange={() => setDirty(true)} className="space-y-4">
        <Card className="overflow-visible">
          <CardHeader><CardTitle>Assunto</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="question-subject">Disciplina</Label>
              <Select
                value={subjectId || null}
                onValueChange={(value) => { setSubjectId(value ?? ''); setTopicId(''); setDirty(true) }}
                items={availableSubjects.map((subject) => ({ value: subject.id, label: subject.name }))}
              >
                <SelectTrigger id="question-subject" className="w-full"><SelectValue placeholder="Escolha a disciplina" /></SelectTrigger>
                <SelectContent>
                  {availableSubjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="question-topic">Assunto</Label>
              <Select
                value={topicId || null}
                onValueChange={(value) => { setTopicId(value ?? ''); setDirty(true) }}
                items={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
                disabled={!subjectId || topics.length === 0}
              >
                <SelectTrigger id="question-topic" className="w-full">
                  <SelectValue placeholder={subjectId && topics.length === 0 ? 'Nenhum assunto cadastrado' : 'Escolha o assunto'} />
                </SelectTrigger>
                <SelectContent>
                  {topics.map((topic) => <SelectItem key={topic.id} value={topic.id}>{topicLabel(topic)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button type="button" variant="ghost" size="sm" disabled={!subjectId} onClick={() => setCreatingTopic(true)}><Plus />Criar assunto</Button>
            </div>
            <div className="sm:col-span-2">
              <DifficultyField value={difficulty} onChange={(value) => { setDifficulty(value); setDirty(true) }} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Questão</CardTitle>
            <CardDescription>Marque o círculo ao lado da alternativa correta.</CardDescription>
          </CardHeader>
          <CardContent>
            <QuestionFields idPrefix="question" value={draft} onChange={(next) => { setDraft(next); setDirty(true) }} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="question-shared">Compartilhar com os professores da escola</Label>
              <p className="mt-1 text-sm text-muted-foreground">Eles podem ver a questão, mas só você pode editá-la. O gestor vê a questão mesmo sem compartilhar.</p>
            </div>
            <Switch id="question-shared" checked={shared} onCheckedChange={(checked) => { setShared(checked); setDirty(true) }} />
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {savedAgain && <p className="text-sm text-muted-foreground">Questão salva. Escreva a próxima.</p>}
          {pending.length > 0 && <p className="text-sm text-muted-foreground">Falta preencher: {pending.join(', ')}.</p>}
          <Button type="button" variant="outline" onClick={() => navigate('/questions')}>Cancelar</Button>
          {!question && (
            <Button type="submit" variant="outline" disabled={saveMutation.isPending || pending.length > 0} onClick={() => { keepGoing.current = true }}>
              Salvar e criar outra
            </Button>
          )}
          <Button type="submit" disabled={saveMutation.isPending || pending.length > 0} onClick={() => { keepGoing.current = false }}>{saveMutation.isPending ? 'Salvando…' : 'Salvar questão'}</Button>
        </div>
      </form>

      {creatingTopic && (
        <NewTopicDialog
          subjectId={subjectId}
          subjectName={subjects.find((subject) => subject.id === subjectId)?.name ?? 'esta disciplina'}
          onClose={() => setCreatingTopic(false)}
          onCreated={(topic) => { setTopicId(topic.id); setCreatingTopic(false); setDirty(true) }}
        />
      )}
    </div>
  )
}
