import { useEffect, useState } from 'react'
import type { Question } from '@education-gestor/types'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { SearchInput } from '../../../components/SearchInput'
import { Button } from '../../../components/ui/button'
import { Checkbox } from '../../../components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { DifficultyBadge } from '../../questions/components/DifficultyBadge'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { useQuestions, useTopics } from '../../questions/hooks/useQuestions'
import { alternativeLetter, topicLabel } from '../../questions/labels'
import { shortTopic } from '../labels'

const PAGE_SIZE = 10

const DIFFICULTY_FILTERS = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Média' },
  { value: 'hard', label: 'Difícil' },
  { value: 'unset', label: 'Não informada' },
]

interface BankQuestionsDialogProps {
  subjectId: string
  /** Questões que já estão na avaliação */
  usedIds: string[]
  onClose: () => void
  onAdd: (questions: Question[]) => void
}

export function BankQuestionsDialog({ subjectId, usedIds, onClose, onAdd }: BankQuestionsDialogProps) {
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [topicId, setTopicId] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Question[]>([])
  const { data: topics = [] } = useTopics(subjectId)

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchText.trim()); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [searchText])

  const { data, isLoading } = useQuestions({
    scope: 'all',
    subjectId,
    topicId: topicId || undefined,
    difficulty: difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard' || difficulty === 'unset' ? difficulty : undefined,
    search: search || undefined,
    page,
    limit: PAGE_SIZE,
  })
  const questions = data?.data ?? []

  function toggle(question: Question) {
    setSelected((current) => (current.some((item) => item.id === question.id)
      ? current.filter((item) => item.id !== question.id)
      : [...current, question]))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Escolher do banco de questões</DialogTitle>
          <DialogDescription>A avaliação guarda uma cópia. Editar a questão no banco depois não muda esta avaliação.</DialogDescription>
        </DialogHeader>
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Enunciado ou assunto" />
        <div className="grid gap-3 sm:grid-cols-2">
          <FilterSelect
            id="bank-topic"
            label="Assunto"
            allLabel="Todos os assuntos"
            value={topicId}
            options={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
            onChange={(value) => { setTopicId(value); setPage(1) }}
          />
          <FilterSelect
            id="bank-difficulty"
            label="Dificuldade"
            allLabel="Todas"
            value={difficulty}
            options={DIFFICULTY_FILTERS}
            onChange={(value) => { setDifficulty(value); setPage(1) }}
          />
        </div>
        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Carregando questões…</p>
        ) : questions.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {search || topicId || difficulty ? 'Nenhuma questão encontrada.' : 'Ainda não há questões desta disciplina disponíveis para você.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {questions.map((question) => {
              const used = usedIds.includes(question.id)
              return (
                <li key={question.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-data-checked:ring-2 has-data-checked:ring-inset has-data-checked:ring-primary has-data-disabled:cursor-not-allowed has-data-disabled:opacity-60">
                    <Checkbox
                      className="mt-0.5"
                      checked={used || selected.some((item) => item.id === question.id)}
                      disabled={used}
                      onCheckedChange={() => toggle(question)}
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="line-clamp-2 break-words">{question.statement}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{shortTopic(question)} · Gabarito {alternativeLetter(question.correctIndex)}{used && ' · Já está na avaliação'}</span>
                        <DifficultyBadge difficulty={question.difficulty} />
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        {(data?.total ?? 0) > PAGE_SIZE && <DataTablePagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={selected.length === 0} onClick={() => onAdd(selected)}>
            {selected.length === 0 ? 'Adicionar à avaliação' : `Adicionar ${selected.length} à avaliação`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
