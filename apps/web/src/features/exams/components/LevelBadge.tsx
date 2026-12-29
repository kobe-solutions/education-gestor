import type { ExamLevel } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { getLevel } from '../labels'

export function LevelBadge({ level }: { level: ExamLevel }) {
  const { label, soft } = getLevel(level)
  return <Badge variant="secondary" className={soft}>{label}</Badge>
}
