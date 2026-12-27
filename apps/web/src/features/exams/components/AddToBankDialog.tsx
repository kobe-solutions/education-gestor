import { useState } from 'react'
import type { ExamQuestion } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Checkbox } from '../../../components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import { Switch } from '../../../components/ui/switch'
import { alternativeLetter, difficultyLabel } from '../../questions/labels'
import { shortTopic } from '../labels'

interface AddToBankDialogProps {
  questions: ExamQuestion[]
  pending: boolean
  onClose: () => void
  onConfirm: (examQuestionIds: string[], shared: boolean) => void
}

export function AddToBankDialog({ questions, pending, onClose, onConfirm }: AddToBankDialogProps) {
  const [selected, setSelected] = useState(questions.map((question) => question.id))
  const [shared, setShared] = useState(false)

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adicionar ao banco</DialogTitle>
          <DialogDescription>A avaliação guarda a própria cópia. Editar a questão no banco depois não muda esta avaliação.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {questions.map((question) => (
            <li key={question.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-data-checked:ring-2 has-data-checked:ring-inset has-data-checked:ring-primary">
                <Checkbox className="mt-0.5" checked={selected.includes(question.id)} onCheckedChange={() => toggle(question.id)} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="line-clamp-2 break-words">{question.statement}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Questão {question.number} · {shortTopic(question)} · {difficultyLabel(question.difficulty)} · Gabarito {alternativeLetter(question.correctIndex)}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
          <div>
            <Label htmlFor="bank-shared">Compartilhar com os professores da escola</Label>
            <p className="mt-1 text-sm text-muted-foreground">Eles podem ver a questão, mas só você pode editá-la.</p>
          </div>
          <Switch id="bank-shared" checked={shared} onCheckedChange={setShared} />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={selected.length === 0 || pending} onClick={() => onConfirm(selected, shared)}>
            {pending ? 'Adicionando…' : selected.length === 1 ? 'Adicionar questão' : `Adicionar ${selected.length} questões`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
