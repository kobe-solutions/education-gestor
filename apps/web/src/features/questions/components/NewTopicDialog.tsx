import { useState } from 'react'
import type { Topic } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { useCreateTopic, useTopicSeries } from '../hooks/useQuestions'
import { FilterSelect } from './FilterSelect'

interface NewTopicDialogProps {
  subjectId: string
  subjectName: string
  onClose: () => void
  onCreated: (topic: Topic) => void
}

export function NewTopicDialog({ subjectId, subjectName, onClose, onCreated }: NewTopicDialogProps) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [serieId, setSerieId] = useState('')
  const { data: series = [] } = useTopicSeries()
  const createMutation = useCreateTopic(onCreated)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createMutation.mutate({ subjectId, serieId: serieId || null, code: code.trim() || null, name: name.trim() })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo assunto</DialogTitle>
          <DialogDescription>O assunto entra em {subjectName} e fica disponível para todos os professores da escola.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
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
            <Button type="submit" disabled={createMutation.isPending || name.trim().length < 2}>{createMutation.isPending ? 'Criando…' : 'Criar assunto'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
