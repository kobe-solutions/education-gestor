import { ChartNoAxesColumn, Library } from 'lucide-react'
import { PageHead } from '../components/PageHead'
import { TaskSection, type TaskLinkItem } from '../components/TaskNavigation'
import { useAuth } from '../contexts/AuthContext'

export function PedagogicalHubPage() {
  const { payload } = useAuth()
  const isProfessor = payload?.role === 'professor'

  const items: TaskLinkItem[] = [
    {
      to: '/questions',
      icon: Library,
      title: 'Banco de questões',
      description: isProfessor
        ? 'Crie questões por assunto e compartilhe com os professores da escola.'
        : 'Consulte as questões criadas pelos professores da escola.',
      action: 'Acessar questões',
    },
    {
      to: '/exams',
      icon: ChartNoAxesColumn,
      title: 'Análise de dados',
      description: 'Acompanhe os resultados das provas por turma, aluno e assunto.',
      action: 'Ver análise',
    },
  ]

  return (
    <div className="space-y-4">
      <PageHead title="Acompanhamento pedagógico" subtitle="Prepare questões e acompanhe a aprendizagem dos alunos." />
      <TaskSection title="O que você quer fazer?" items={items} />
    </div>
  )
}
