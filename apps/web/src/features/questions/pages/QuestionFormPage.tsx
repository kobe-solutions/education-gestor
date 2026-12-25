import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Library, Plus, X } from 'lucide-react'
import type { Question } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { Switch } from '../../../components/ui/switch'
import { Textarea } from '../../../components/ui/textarea'
import { useAuth } from '../../../contexts/AuthContext'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { NewTopicDialog } from '../components/NewTopicDialog'
import { useQuestion, useSaveQuestion, useTopics } from '../hooks/useQuestions'
import { alternativeLetter, topicLabel } from '../labels'

const MIN_ALTERNATIVES = 2
const MAX_ALTERNATIVES = 5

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
  const [subjectId, setSubjectId] = useState(question?.subjectId ?? '')
  const [topicId, setTopicId] = useState(question?.topicId ?? '')
  const [statement, setStatement] = useState(question?.statement ?? '')
  const [alternatives, setAlternatives] = useState(question?.alternatives ?? ['', '', '', ''])
  const [correctIndex, setCorrectIndex] = useState<number | null>(question?.correctIndex ?? null)
  const [explanation, setExplanation] = useState(question?.explanation ?? '')
  const [shared, setShared] = useState(question?.shared ?? false)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [dirty, setDirty] = useState(false)

  const { data: subjects = [] } = useSubjects()
  const { data: topics = [] } = useTopics(subjectId)
  const saveMutation = useSaveQuestion(question?.id, () => navigate('/questions'))
  useUnsavedChanges(dirty && !saveMutation.isSuccess)

  const pending = [
    !topicId && 'o assunto',
    statement.trim().length < 3 && 'o enunciado',
    alternatives.some((alternative) => !alternative.trim()) && 'todas as alternativas',
    correctIndex === null && 'a alternativa correta',
  ].filter(Boolean)

  function removeAlternative(index: number) {
    setAlternatives(alternatives.filter((_, position) => position !== index))
    if (correctIndex === index) setCorrectIndex(null)
    else if (correctIndex !== null && correctIndex > index) setCorrectIndex(correctIndex - 1)
    setDirty(true)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0 || correctIndex === null) return
    saveMutation.mutate({
      topicId,
      statement: statement.trim(),
      alternatives: alternatives.map((alternative) => alternative.trim()),
      correctIndex,
      explanation: explanation.trim() || null,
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
                items={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
              >
                <SelectTrigger id="question-subject" className="w-full"><SelectValue placeholder="Escolha a disciplina" /></SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Questão</CardTitle>
            <CardDescription>Marque o círculo ao lado da alternativa correta.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="question-statement">Enunciado</Label>
              <Textarea id="question-statement" value={statement} onChange={(event) => setStatement(event.target.value)} rows={5} maxLength={8000} required />
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-sm font-medium">Alternativas</legend>
              {alternatives.map((alternative, index) => {
                const letter = alternativeLetter(index)
                return (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correct-alternative"
                      className="size-5 shrink-0 accent-primary"
                      aria-label={`Alternativa ${letter} é a correta`}
                      checked={correctIndex === index}
                      onChange={() => setCorrectIndex(index)}
                    />
                    <span className="w-5 shrink-0 text-sm font-semibold">{letter})</span>
                    <Input
                      aria-label={`Texto da alternativa ${letter}`}
                      value={alternative}
                      onChange={(event) => setAlternatives(alternatives.map((text, position) => (position === index ? event.target.value : text)))}
                      maxLength={1000}
                      required
                    />
                    {alternatives.length > MIN_ALTERNATIVES && (
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remover alternativa ${letter}`} onClick={() => removeAlternative(index)}><X /></Button>
                    )}
                  </div>
                )
              })}
              {alternatives.length < MAX_ALTERNATIVES && (
                <Button type="button" variant="ghost" size="sm" onClick={() => { setAlternatives([...alternatives, '']); setDirty(true) }}><Plus />Adicionar alternativa</Button>
              )}
            </fieldset>
            <div className="space-y-1.5">
              <Label htmlFor="question-explanation">Resolução (opcional)</Label>
              <Textarea id="question-explanation" value={explanation} onChange={(event) => setExplanation(event.target.value)} rows={3} maxLength={4000} />
            </div>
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
          {pending.length > 0 && <p className="text-sm text-muted-foreground">Falta preencher: {pending.join(', ')}.</p>}
          <Button type="button" variant="outline" onClick={() => navigate('/questions')}>Cancelar</Button>
          <Button type="submit" disabled={saveMutation.isPending || pending.length > 0}>{saveMutation.isPending ? 'Salvando…' : 'Salvar questão'}</Button>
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
