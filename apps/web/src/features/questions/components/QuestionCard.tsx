import { useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronDown, ChevronUp, Lock, Pencil, Trash2, Users } from 'lucide-react'
import type { Question } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { Button, buttonVariants } from '../../../components/ui/button'
import { cn } from '../../../lib/utils'
import { alternativeLetter, topicLabel } from '../labels'
import { DifficultyBadge } from './DifficultyBadge'

interface QuestionCardProps {
  question: Question
  isOwner: boolean
  isSharing: boolean
  onShare: (shared: boolean) => void
  onDelete: () => void
}

export function QuestionCard({ question, isOwner, isSharing, onShare, onDelete }: QuestionCardProps) {
  const [open, setOpen] = useState(false)
  const detailsId = `question-${question.id}`

  return (
    <article className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="info">{question.subjectName}</Badge>
        <Badge variant="outline" className="max-w-full"><span className="truncate">{topicLabel({ code: question.topicCode, name: question.topicName, serieName: question.serieName })}</span></Badge>
        <DifficultyBadge difficulty={question.difficulty} />
        <Badge variant={question.shared ? 'success' : 'secondary'}>
          {question.shared ? <Users aria-hidden /> : <Lock aria-hidden />}
          {question.shared ? 'Compartilhada' : 'Não compartilhada'}
        </Badge>
      </div>

      <p className={cn('mt-3 whitespace-pre-wrap break-words text-sm', !open && 'line-clamp-3')}>{question.statement}</p>

      {open && (
        <div id={detailsId} className="mt-3 space-y-3">
          <ol className="space-y-1.5">
            {question.alternatives.map((alternative, index) => {
              const correct = index === question.correctIndex
              return (
                <li key={index} className={cn('flex items-start gap-2 rounded-lg border px-3 py-2 text-sm', correct && 'border-primary bg-accent font-medium')}>
                  <span className="font-semibold">{alternativeLetter(index)})</span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{alternative}</span>
                  {correct && <span className="flex shrink-0 items-center gap-1 text-xs text-primary"><Check className="size-3.5" aria-hidden />Correta</span>}
                </li>
              )
            })}
          </ol>
          {question.explanation && (
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground"><span className="font-semibold text-foreground">Resolução: </span>{question.explanation}</p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">
          {isOwner ? 'Criada por você' : `Criada por ${question.authorName}`} em {new Date(question.createdAt).toLocaleDateString('pt-BR')}
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={open ? detailsId : undefined} onClick={() => setOpen((value) => !value)}>
            {open ? <ChevronUp /> : <ChevronDown />}{open ? 'Ocultar alternativas' : 'Ver alternativas'}
          </Button>
          {isOwner && (
            <>
              <Button variant="ghost" size="sm" disabled={isSharing} onClick={() => onShare(!question.shared)}>
                {question.shared ? <Lock /> : <Users />}{question.shared ? 'Parar de compartilhar' : 'Compartilhar'}
              </Button>
              <Link to={`/questions/${question.id}/edit`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><Pencil />Editar</Link>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}><Trash2 />Excluir</Button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
