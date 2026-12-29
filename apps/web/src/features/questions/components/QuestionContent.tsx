import { Check } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { alternativeLetter } from '../labels'

interface QuestionContentProps {
  statement: string
  statementImages?: string[]
  alternatives?: string[]
  alternativeImages?: (string | null)[]
  correctIndex?: number
  showCorrect?: boolean
  className?: string
}

export function QuestionStatement({ statement, statementImages = [] }: Pick<QuestionContentProps, 'statement' | 'statementImages'>) {
  return (
    <div className="space-y-2">
      {statement && <p className="whitespace-pre-wrap break-words text-sm">{statement}</p>}
      {statementImages.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {statementImages.map((url) => (
            <li key={url}>
              <img src={url} alt="Figura do enunciado" className="max-h-48 max-w-full rounded-md border object-contain" />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function QuestionContent({
  statement,
  statementImages = [],
  alternatives,
  alternativeImages = [],
  correctIndex,
  showCorrect = false,
  className,
}: QuestionContentProps) {
  return (
    <div className={cn('space-y-3', className)}>
      <QuestionStatement statement={statement} statementImages={statementImages} />
      {alternatives && (
        <ol className="space-y-1.5">
          {alternatives.map((alternative, index) => {
            const correct = showCorrect && correctIndex === index
            const imageUrl = alternativeImages[index]
            return (
              <li
                key={index}
                className={cn('flex flex-col gap-2 rounded-lg border px-3 py-2 text-sm', correct && 'border-primary bg-accent font-medium')}
              >
                <div className="flex items-start gap-2">
                  <span className="font-semibold">{alternativeLetter(index)})</span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{alternative}</span>
                  {correct && (
                    <span className="flex shrink-0 items-center gap-1 text-xs text-primary">
                      <Check className="size-3.5" aria-hidden />Correta
                    </span>
                  )}
                </div>
                {imageUrl && (
                  <img src={imageUrl} alt={`Figura da alternativa ${alternativeLetter(index)}`} className="max-h-36 max-w-full rounded-md border object-contain" />
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}