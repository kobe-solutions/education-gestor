import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { QuestionDifficulty, Topic } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { DifficultyField } from '../../questions/components/DifficultyField'
import { NewTopicDialog } from '../../questions/components/NewTopicDialog'
import { emptyAlternativeImages, QuestionFields, questionDraftPending, type QuestionDraft } from '../../questions/components/QuestionFields'
import { topicLabel } from '../../questions/labels'

export interface StandaloneQuestion {
  topicId: string
  statement: string
  statementImages: string[]
  alternatives: string[]
  alternativeImages: (string | null)[]
  correctIndex: number
  explanation: string | null
  difficulty: QuestionDifficulty
}

interface StandaloneQuestionDialogProps {
  subjectId: string
  subjectName: string
  topics: Topic[]
  initial?: Omit<StandaloneQuestion, 'difficulty'> & { difficulty: QuestionDifficulty | null }
  onClose: () => void
  onSave: (question: StandaloneQuestion) => void
}

/** Não grava na API: a questão entra na lista e só é salva com a avaliação. */
export function StandaloneQuestionDialog({ subjectId, subjectName, topics, initial, onClose, onSave }: StandaloneQuestionDialogProps) {
  const [topicId, setTopicId] = useState(initial?.topicId ?? '')
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | null>(initial?.difficulty ?? null)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const initialAlternatives = initial?.alternatives ?? ['', '', '', '']
  const [draft, setDraft] = useState<QuestionDraft>({
    statement: initial?.statement ?? '',
    statementImages: initial?.statementImages ?? [],
    alternatives: initialAlternatives,
    alternativeImages: initial?.alternativeImages ?? emptyAlternativeImages(initialAlternatives.length),
    correctIndex: initial?.correctIndex ?? null,
    explanation: initial?.explanation ?? '',
  })
  const pending = [!topicId && 'o assunto', !difficulty && 'a dificuldade', ...questionDraftPending(draft)].filter((item): item is string => !!item)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (pending.length > 0 || draft.correctIndex === null || !difficulty) return
    onSave({
      topicId,
      statement: draft.statement.trim(),
      statementImages: draft.statementImages,
      alternatives: draft.alternatives.map((alternative) => alternative.trim()),
      alternativeImages: draft.alternativeImages,
      correctIndex: draft.correctIndex,
      explanation: draft.explanation.trim() || null,
      difficulty,
    })
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{initial ? 'Editar questão' : 'Escrever questão'}</DialogTitle>
            <DialogDescription>A questão entra na lista e só é gravada quando você salvar a avaliação.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="standalone-topic">Assunto</Label>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    value={topicId || null}
                    onValueChange={(value) => setTopicId(value ?? '')}
                    items={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
                    disabled={topics.length === 0}
                  >
                    <SelectTrigger id="standalone-topic" className="w-full">
                      <SelectValue placeholder={topics.length === 0 ? 'Nenhum assunto cadastrado' : 'Escolha o assunto'} />
                    </SelectTrigger>
                    <SelectContent>
                      {topics.map((topic) => <SelectItem key={topic.id} value={topic.id}>{topicLabel(topic)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setCreatingTopic(true)}><Plus />Criar assunto</Button>
              </div>
            </div>
            <DifficultyField value={difficulty} onChange={setDifficulty} />
            <QuestionFields idPrefix="standalone" value={draft} onChange={setDraft} />
            <DialogFooter className="flex-wrap items-center gap-3 sm:justify-end">
              {pending.length > 0 && <p className="text-sm text-muted-foreground">Falta preencher: {pending.join(', ')}.</p>}
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={pending.length > 0}>{initial ? 'Atualizar questão' : 'Incluir questão'}</Button>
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
