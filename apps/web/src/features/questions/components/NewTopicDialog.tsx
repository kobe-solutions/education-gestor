import { useState } from 'react'
import type { Topic } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { useCreateTopic, useTopicSeries } from '../hooks/useQuestions'
import { FilterSelect } from './FilterSelect'

interface NewTopicDialogProps {
  subjectId?: string
  subjectName?: string
  subjects?: { id: string; name: string }[]
  onClose: () => void
  onCreated: (topic: Topic) => void
}

export function NewTopicDialog({ subjectId, subjectName, subjects = [], onClose, onCreated }: NewTopicDialogProps) {
  const [chosenSubjectId, setChosenSubjectId] = useState(subjectId ?? '')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [serieId, setSerieId] = useState('')
  const { data: series = [] } = useTopicSeries()
  const createMutation = useCreateTopic(onCreated)
  const selectedName = subjectName ?? subjects.find((subject) => subject.id === chosenSubjectId)?.name

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // O diálogo pode estar em portal dentro de outro formulário; sem isto o envio sobe e grava a questão.
    event.stopPropagation()
    if (!chosenSubjectId) return
    createMutation.mutate({ subjectId: chosenSubjectId, serieId: serieId || null, code: code.trim() || null, name: name.trim() })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo assunto</DialogTitle>
          <DialogDescription>
            {selectedName
              ? `O assunto entra em ${selectedName} e fica disponível para todos os professores da escola.`
              : 'Escolha a disciplina. O assunto fica disponível para todos os professores da escola.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!subjectId && (
            <FilterSelect
              id="topic-subject"
              label="Disciplina"
              allLabel="Escolha a disciplina"
              value={chosenSubjectId}
              options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
              onChange={setChosenSubjectId}
            />
          )}
          <div className="space-y-1.5">
            <Label htmlFor="topic-name">Nome do assunto</Label>
            <Input id="topic-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={160} placeholder="Ex.: Interpretação de texto" required autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="topic-code">Código do descritor (opcional)</Label>
            <Input id="topic-code" value={code} onChange={(event) => setCode(event.target.value)} maxLength={20} placeholder="Ex.: D01" />
          </div>
          <FilterSelect
            id="topic-serie"
            label="Série (opcional)"
            allLabel="Todas as séries"
            value={serieId}
            options={series.map((serie) => ({ value: serie.id, label: `${serie.name} · ${serie.educationLevelName}` }))}
            onChange={setSerieId}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={createMutation.isPending || !chosenSubjectId || name.trim().length < 2}>{createMutation.isPending ? 'Criando…' : 'Criar assunto'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
