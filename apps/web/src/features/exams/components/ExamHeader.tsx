import { Link, useLocation } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import type { Exam } from '@education-gestor/types'
import { PageHead } from '../../../components/PageHead'
import { buttonVariants } from '../../../components/ui/button'
import { formatDateBR } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { describeExam, getKind } from '../labels'

const AREAS = {
  activities: {
    back: 'Simulados e Atividades',
    tabs: [{ path: 'edit', label: 'Questões e gabarito' }, { path: 'answers', label: 'Registrar resultados' }],
    other: { path: 'exams', tab: 'results', label: 'Ver análise' },
  },
  exams: {
    back: 'Análise de dados',
    tabs: [{ path: 'results', label: 'Resultado' }, { path: 'map', label: 'Mapa de acertos' }],
    other: { path: 'activities', tab: 'answers', label: 'Registrar resultados' },
  },
}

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
  const area = pathname.startsWith('/activities') ? 'activities' : 'exams'
  const { back, tabs, other } = AREAS[area]
  const current = pathname.split('/').pop()
  const classes = exam.classes.filter((item) => item.canAccess)
  return (
    <header className="space-y-4">
      <Link to={`/${area}`} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"><ArrowLeft aria-hidden className="size-4" />{back}</Link>
      <PageHead
        title={exam.title}
        subtitle={`${getKind(exam.kind).label} · ${describeExam(exam, exam.questions.length, formatDateBR(exam.date))}`}
        actions={<Link to={`/${other.path}/${exam.id}/${other.tab}?classId=${classId}`} className={buttonVariants({ variant: 'outline' })}>{other.label}</Link>}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Seções da avaliação" className={group}>
          {tabs.map((tab) => (
            <Link key={tab.path} to={`/${area}/${exam.id}/${tab.path}?classId=${classId}`} replace aria-current={tab.path === current ? 'page' : undefined} className={itemClass(tab.path === current)}>{tab.label}</Link>
          ))}
        </nav>
        {current !== 'edit' && classes.length > 1 && (
          <nav aria-label="Turma" className={group}>
            {classes.map((item) => (
              <Link key={item.id} to={`/${area}/${exam.id}/${current}?classId=${item.id}`} replace aria-current={item.id === classId ? 'true' : undefined} className={itemClass(item.id === classId)}>{item.name}</Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  )
}
