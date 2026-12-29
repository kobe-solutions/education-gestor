import { Plus, X } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Textarea } from '../../../components/ui/textarea'
import { alternativeLetter } from '../labels'
import { QuestionImageAttach } from './QuestionImageAttach'

const MIN_ALTERNATIVES = 2
const MAX_ALTERNATIVES = 5

export function emptyAlternativeImages(count: number) {
  return Array.from({ length: count }, () => null)
}

export interface QuestionDraft {
  statement: string
  statementImages: string[]
  alternatives: string[]
  alternativeImages: (string | null)[]
  correctIndex: number | null
  explanation: string
}

interface QuestionFieldsProps {
  idPrefix: string
  value: QuestionDraft
  onChange: (value: QuestionDraft) => void
}

/** Enunciado, alternativas, letra correta e resolução. Usado no banco e na questão avulsa. */
export function QuestionFields({ idPrefix, value, onChange }: QuestionFieldsProps) {
  const { statement, statementImages, alternatives, alternativeImages, correctIndex, explanation } = value

  function removeAlternative(index: number) {
    const next = alternatives.filter((_, position) => position !== index)
    const nextImages = alternativeImages.filter((_, position) => position !== index)
    let nextCorrect = correctIndex
    if (correctIndex === index) nextCorrect = null
    else if (correctIndex !== null && correctIndex > index) nextCorrect = correctIndex - 1
    onChange({ ...value, alternatives: next, alternativeImages: nextImages, correctIndex: nextCorrect })
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-statement`}>Enunciado</Label>
        <Textarea id={`${idPrefix}-statement`} value={statement} onChange={(event) => onChange({ ...value, statement: event.target.value })} rows={5} maxLength={8000} required />
        <QuestionImageAttach
          id={`${idPrefix}-statement-images`}
          label="Opcional: imagens no enunciado"
          urls={statementImages}
          onChange={(urls) => onChange({ ...value, statementImages: urls })}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Alternativas</legend>
        {alternatives.map((alternative, index) => {
          const letter = alternativeLetter(index)
          return (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name={`${idPrefix}-correct`}
                className="size-5 shrink-0 accent-primary"
                aria-label={`Alternativa ${letter} é a correta`}
                checked={correctIndex === index}
                onChange={() => onChange({ ...value, correctIndex: index })}
              />
              <span className="w-5 shrink-0 text-sm font-semibold">{letter})</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <Input
                  aria-label={`Texto da alternativa ${letter}`}
                  value={alternative}
                  onChange={(event) => onChange({ ...value, alternatives: alternatives.map((text, position) => (position === index ? event.target.value : text)) })}
                  maxLength={1000}
                  required
                />
                <QuestionImageAttach
                  id={`${idPrefix}-alt-${index}-image`}
                  label="Opcional: uma imagem por alternativa"
                  urls={alternativeImages[index] ? [alternativeImages[index]!] : []}
                  max={1}
                  compact
                  onChange={(urls) => onChange({
                    ...value,
                    alternativeImages: alternativeImages.map((url, position) => (position === index ? (urls[0] ?? null) : url)),
                  })}
                />
              </div>
              {alternatives.length > MIN_ALTERNATIVES && (
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remover alternativa ${letter}`} onClick={() => removeAlternative(index)}><X /></Button>
              )}
            </div>
          )
        })}
        {alternatives.length < MAX_ALTERNATIVES && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...value, alternatives: [...alternatives, ''], alternativeImages: [...alternativeImages, null] })}><Plus />Adicionar alternativa</Button>
        )}
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-explanation`}>Resolução (opcional)</Label>
        <Textarea id={`${idPrefix}-explanation`} value={explanation} onChange={(event) => onChange({ ...value, explanation: event.target.value })} rows={3} maxLength={4000} />
      </div>
    </div>
  )
}

export function questionDraftPending(draft: QuestionDraft) {
  return [
    draft.statement.trim().length < 3 && 'o enunciado',
    draft.alternatives.some((alternative) => !alternative.trim()) && 'todas as alternativas',
    draft.correctIndex === null && 'a alternativa correta',
  ].filter((item): item is string => !!item)
}
