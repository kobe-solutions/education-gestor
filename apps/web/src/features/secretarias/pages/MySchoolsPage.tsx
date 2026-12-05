import { useNavigate } from 'react-router'
import { Users } from 'lucide-react'
import { useAuth } from '../../../contexts/AuthContext'
import { useSchoolContext } from '../../../contexts/SchoolContext'
import { useSecretariaSchools } from '../hooks/useSecretarias'
import type { SecretariaPayload } from '@education-gestor/types'
import { Surface } from '../../../components/Surface'
import { Button } from '../../../components/ui/button'
import { StatusBadge } from '../../../components/StatusBadge'
import { toast } from '../../../lib/toast'

export function MySchoolsPage() {
  const { payload } = useAuth()
  const { activeSchoolId, setActiveSchool } = useSchoolContext()
  const navigate = useNavigate()

  const secretariaId = (payload as SecretariaPayload).secretariaId
  const { data: schools, isLoading } = useSecretariaSchools(secretariaId)

  function handleAccess(schoolId: string, schoolName: string) {
    setActiveSchool(schoolId, schoolName)
    toast.success(`Você está operando na escola ${schoolName}.`)
    navigate('/')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Escolas da rede</h1>
        <p className="mt-1 text-sm text-muted-foreground">Escolha uma escola para consultar e administrar os dados dela.</p>
      </div>

      {isLoading && <p className="text-muted-foreground text-sm">Carregando escolas...</p>}

      {!isLoading && schools?.length === 0 && (
        <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Ainda não há escolas vinculadas à sua rede.</p>
          <p className="mt-1">Peça ao administrador da plataforma para vincular uma escola antes de começar a operar.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {schools?.map((school) => {
          const isActive = activeSchoolId === school.id
          return (
            <Surface key={school.id} className={'p-4 ' + (isActive ? 'border-primary' : '')}>
              <div className="flex items-start justify-between gap-2 mb-3">
                <h3 className="text-base font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{school.name}</h3>
                {isActive && <StatusBadge status="true" kind="active" />}
              </div>
              <p className="text-sm mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>{school.email}</p>
              <p className="text-xs mb-3 flex items-center gap-1.5 text-muted-foreground">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span>{school.studentCount ?? 0} {(school.studentCount ?? 0) === 1 ? 'aluno' : 'alunos'}</span>
              </p>
              <Button
                size="sm"
                variant={isActive ? 'secondary' : 'default'}
                onClick={() => handleAccess(school.id, school.name)}
              >
                {isActive ? 'Escola em uso' : 'Acessar esta escola'}
              </Button>
            </Surface>
          )
        })}
      </div>
    </div>
  )
}
