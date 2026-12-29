import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import type { Question, QuestionDifficulty } from '@education-gestor/types'
import { DifficultyField } from './DifficultyField'
import { NewTopicDialog } from './NewTopicDialog'
import { emptyAlternativeImages, QuestionFields, questionDraftPending, type QuestionDraft } from './QuestionFields'
import { useSaveQuestion, useTopics } from '../hooks/useQuestions'
import { topicLabel } from '../labels'

interface QuickQuestionDialogProps {
  subjectId: string
  subjectName: string
  onClose: () => void
  onCreated: (question: Question) => void
}

export function QuickQuestionDialog({ subjectId, subjectName, onClose, onCreated }: QuickQuestionDialogProps) {
  const [topicId, setTopicId] = useState('')
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | null>(null)
  const [draft, setDraft] = useState<QuestionDraft>({
    statement: '',
    statementImages: [],
    alternatives: ['', '', '', ''],
    alternativeImages: emptyAlternativeImages(4),
    correctIndex: null,
    explanation: '',
  })
  const { data: topics = [] } = useTopics(subjectId)
  const pending = [
    !topicId && 'o assunto',
    !difficulty && 'a dificuldade',
    ...questionDraftPending(draft),
  ].filter((item): item is string => !!item)
  const saveMutation = useSaveQuestion(undefined, onCreated)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0 || draft.correctIndex === null || !difficulty) return
    saveMutation.mutate({
      topicId,
      statement: draft.statement.trim(),
      statementImages: draft.statementImages,
      alternatives: draft.alternatives.map((alternative) => alternative.trim()),
      alternativeImages: draft.alternativeImages,
      correctIndex: draft.correctIndex,
      explanation: draft.explanation.trim() || null,
      difficulty,
      shared: false,
    })
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Nova questão</DialogTitle>
            <DialogDescription>A questão será salva no banco e adicionada a esta avaliação.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="quick-question-topic">Assunto</Label>
              <Select
                value={topicId || null}
                onValueChange={(value) => setTopicId(value ?? '')}
                items={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
              >
                <SelectTrigger id="quick-question-topic" className="w-full">
                  <SelectValue placeholder={topics.length === 0 ? 'Nenhum assunto cadastrado' : 'Escolha o assunto'} />
                </SelectTrigger>
                <SelectContent>
                  {topics.map((topic) => <SelectItem key={topic.id} value={topic.id}>{topicLabel(topic)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button type="button" variant="ghost" size="sm" disabled={saveMutation.isPending} onClick={() => setCreatingTopic(true)}>
                Criar assunto
              </Button>
            </div>
            <QuestionFields idPrefix="quick-question" value={draft} onChange={setDraft} />
            <DifficultyField value={difficulty} onChange={setDifficulty} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={saveMutation.isPending || pending.length > 0}>
                {saveMutation.isPending ? 'Salvando…' : 'Salvar e adicionar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {creatingTopic && (
        <NewTopicDialog
          subjectId={subjectId}
          subjectName={subjectName}
          onClose={() => setCreatingTopic(false)}
          onCreated={(topic) => { setTopicId(topic.id); setCreatingTopic(false) }}
        />
      )}
    </>
  )
}
