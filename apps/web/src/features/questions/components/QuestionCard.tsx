import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, ChevronUp, Lock, Pencil, Trash2, Users } from 'lucide-react'
import type { Question } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { Button, buttonVariants } from '../../../components/ui/button'
import { QuestionContent } from './QuestionContent'
import { topicLabel } from '../labels'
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

      {!open ? (
        <div className="mt-3 space-y-2">
          <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm">{question.statement}</p>
          {question.statementImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {question.statementImages.slice(0, 2).map((url) => (
                <img key={url} src={url} alt="" className="h-14 w-14 rounded-md border object-cover" />
              ))}
              {question.statementImages.length > 2 && (
                <span className="self-center text-xs text-muted-foreground">+{question.statementImages.length - 2} imagens</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div id={detailsId} className="mt-3 space-y-3">
          <QuestionContent
            statement={question.statement}
            statementImages={question.statementImages}
            alternatives={question.alternatives}
            alternativeImages={question.alternativeImages}
            correctIndex={question.correctIndex}
            showCorrect
          />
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
