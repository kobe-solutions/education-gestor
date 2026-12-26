import { useState } from 'react'
import type { Topic } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { QuestionFields, questionDraftPending, type QuestionDraft } from '../../questions/components/QuestionFields'
import { topicLabel } from '../../questions/labels'

export interface StandaloneQuestion {
  topicId: string
  statement: string
  alternatives: string[]
  correctIndex: number
  explanation: string | null
}

interface StandaloneQuestionDialogProps {
  topics: Topic[]
  initial?: StandaloneQuestion
  onClose: () => void
  onSave: (question: StandaloneQuestion) => void
}

/** Não grava na API: a questão entra na lista e só é salva com a avaliação. */
export function StandaloneQuestionDialog({ topics, initial, onClose, onSave }: StandaloneQuestionDialogProps) {
  const [topicId, setTopicId] = useState(initial?.topicId ?? '')
  const [draft, setDraft] = useState<QuestionDraft>({
    statement: initial?.statement ?? '',
    alternatives: initial?.alternatives ?? ['', '', '', ''],
    correctIndex: initial?.correctIndex ?? null,
    explanation: initial?.explanation ?? '',
  })
  const pending = [!topicId && 'o assunto', ...questionDraftPending(draft)].filter((item): item is string => !!item)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.length > 0 || draft.correctIndex === null) return
    onSave({
      topicId,
      statement: draft.statement.trim(),
      alternatives: draft.alternatives.map((alternative) => alternative.trim()),
      correctIndex: draft.correctIndex,
      explanation: draft.explanation.trim() || null,
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? 'Editar questão' : 'Escrever questão'}</DialogTitle>
          <DialogDescription>A questão entra na lista e só é gravada quando você salvar a avaliação.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="standalone-topic">Assunto</Label>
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
          <QuestionFields idPrefix="standalone" value={draft} onChange={setDraft} />
          <DialogFooter className="flex-wrap items-center gap-3 sm:justify-end">
            {pending.length > 0 && <p className="text-sm text-muted-foreground">Falta preencher: {pending.join(', ')}.</p>}
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={pending.length > 0}>{initial ? 'Atualizar questão' : 'Incluir questão'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
