import { Link, useLocation } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import type { Exam } from '@education-gestor/types'
import { PageHead } from '../../../components/PageHead'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { describeExam } from '../labels'

const TABS = [
  { path: 'results', label: 'Resultado' },
  { path: 'map', label: 'Mapa de acertos' },
  { path: 'answers', label: 'Lançar respostas' },
  { path: 'edit', label: 'Gabarito' },
]

const group = 'flex max-w-full flex-wrap gap-1 rounded-lg border bg-card p-1'

function itemClass(active: boolean) {
  return cn(
    'inline-flex min-h-11 items-center rounded-md px-3.5 text-sm font-medium transition-colors',
    active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  )
}

/** Abas e turmas são links: a escolha fica na URL e o aviso de alterações não salvas vale para elas. */
export function ExamHeader({ exam, classId }: { exam: Exam; classId: string }) {
  const { pathname } = useLocation()
  const current = pathname.split('/').pop()
  const classes = exam.classes.filter((item) => item.canAccess)
  return (
    <header className="space-y-4">
      <Link to="/exams" className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"><ArrowLeft aria-hidden className="size-4" />Todas as provas</Link>
      <PageHead title={exam.title} subtitle={describeExam(exam, exam.questions.length, formatDateBR(exam.date))} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Seções da prova" className={group}>
          {TABS.map((tab) => (
            <Link key={tab.path} to={`/exams/${exam.id}/${tab.path}?classId=${classId}`} replace aria-current={tab.path === current ? 'page' : undefined} className={itemClass(tab.path === current)}>{tab.label}</Link>
          ))}
        </nav>
        {current !== 'edit' && classes.length > 1 && (
          <nav aria-label="Turma" className={group}>
            {classes.map((item) => (
              <Link key={item.id} to={`/exams/${exam.id}/${current}?classId=${item.id}`} replace aria-current={item.id === classId ? 'true' : undefined} className={itemClass(item.id === classId)}>{item.name}</Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  )
}
