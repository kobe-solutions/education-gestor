import type { ExamKind } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { getKind } from '../labels'

export function KindBadge({ kind }: { kind: ExamKind }) {
  return <Badge variant={kind === 'mock_exam' ? 'info' : 'secondary'}>{getKind(kind).label}</Badge>
}
