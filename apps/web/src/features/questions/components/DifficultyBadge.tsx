import type { QuestionDifficulty } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { difficultyLabel } from '../labels'

export function DifficultyBadge({ difficulty }: { difficulty: QuestionDifficulty | null }) {
  return <Badge variant="secondary">{difficultyLabel(difficulty)}</Badge>
}
