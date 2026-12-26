import { ChartNoAxesColumn } from 'lucide-react'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'

export function ExamsPage() {
  return (
    <div className="space-y-4">
      <PageHead title="Análise de dados" subtitle="Resultados das provas por turma, aluno e assunto." />
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={ChartNoAxesColumn}
          title="Análise de dados em desenvolvimento"
          description="O cadastro de provas e os resultados dos alunos vão aparecer aqui."
        />
      </div>
    </div>
  )
}
