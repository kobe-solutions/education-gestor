import type { QuestionDifficulty } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Label } from '../../../components/ui/label'
import { DIFFICULTIES } from '../labels'

interface DifficultyFieldProps {
  value: QuestionDifficulty | null
  onChange: (value: QuestionDifficulty) => void
  optional?: boolean
}

export function DifficultyField({ value, onChange, optional = false }: DifficultyFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label>{optional ? 'Dificuldade (opcional)' : 'Dificuldade'}</Label>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Dificuldade">
        {DIFFICULTIES.filter((item) => item.value !== null).map((item) => (
          <Button
            key={item.value}
            type="button"
            variant={value === item.value ? 'default' : 'outline'}
            role="radio"
            aria-checked={value === item.value}
            onClick={() => onChange(item.value!)}
          >
            {item.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
