import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Camera, ScanFace, UserPlus } from 'lucide-react'
import type { FacialEnrollmentStatus, FacialStudentOverview } from '@education-gestor/types'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { SearchInput } from '../../../components/SearchInput'
import { StatusBadge } from '../../../components/StatusBadge'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { useFacialSettings, useFacialStudentsOverview } from '../hooks/useFacial'
import { FacialStudentCard } from './FacialStudentCard'

const ENROLLMENT_LABELS: Record<FacialEnrollmentStatus, string> = {
  not_enrolled: 'Não cadastrado',
  capture_requested: 'Captura pendente',
  active: 'Ativo',
  failed: 'Falha na captura',
  revoked: 'Revogado',
}

const ENROLLMENT_BADGE: Record<FacialEnrollmentStatus, 'success' | 'warning' | 'danger' | 'outline'> = {
  not_enrolled: 'outline',
  capture_requested: 'warning',
  active: 'success',
  failed: 'danger',
  revoked: 'danger',
}

function actionLabel(status: FacialEnrollmentStatus): string {
  if (status === 'active') return 'Recapturar facial'
  if (status === 'capture_requested') return 'Continuar cadastro'
  return 'Cadastrar facial'
}

function StudentEnrollmentDetail({ student }: { student: FacialStudentOverview }) {
  return (
    <FacialStudentCard
      studentId={student.studentId}
      studentName={student.name}
    />
  )
}

export function FacialEnrollmentPanel() {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<FacialStudentOverview | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [searchInput])

  const { data: overview, isLoading, isError, isFetching } = useFacialStudentsOverview({
    page,
    limit,
    search,
  })
  const { data: settings } = useFacialSettings()

  const students = overview?.data ?? []
  const total = overview?.total ?? 0

  function handleSearchChange(value: string) {
    setSearchInput(value)
    setPage(1)
  }

  function handleLimitChange(nextLimit: number) {
    setLimit(nextLimit)
    setPage(1)
  }

  return (
    <div className="space-y-4">
      {settings && !settings.facialRecognitionEnabled && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          O reconhecimento facial está desativado para esta escola. Habilite na aba Configuração
          antes de cadastrar alunos.
        </p>
      )}
      {settings && !settings.engineConfigured && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          O motor facial não está configurado no servidor. O cadastro ficará indisponível.
        </p>
      )}

      {selected ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Cadastro facial — {selected.name}</h2>
              <p className="text-xs text-muted-foreground">
                Capture as 5 fotos necessárias para o reconhecimento facial.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/students/${selected.studentId}`} className="text-xs text-primary underline-offset-4 hover:underline">
                Abrir cadastro do aluno
              </Link>
              <Button size="sm" variant="outline" onClick={() => setSelected(null)}>
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar à lista
              </Button>
            </div>
          </div>
          <StudentEnrollmentDetail student={selected} />
        </div>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  Cadastro facial de alunos
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Selecione um aluno para cadastrar ou recapturar as 5 fotos faciais. A foto comum do
                  aluno não é usada como modelo biométrico.
                </p>
              </div>
              <SearchInput
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Buscar aluno ou matrícula…"
                className="w-full sm:w-64"
                name="facial-enrollment-search"
              />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : isError ? (
              <p className="text-sm text-muted-foreground">
                Não foi possível carregar os alunos para cadastro facial.
              </p>
            ) : students.length === 0 ? (
              <EmptyState
                icon={ScanFace}
                title={search ? 'Nenhum aluno encontrado' : 'Nenhum aluno cadastrado'}
                description={
                  search
                    ? 'Tente outro nome ou matrícula.'
                    : 'Cadastre um aluno antes de registrar a facial.'
                }
              />
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Aluno</TableHead>
                        <TableHead>Matrícula</TableHead>
                        <TableHead>Cadastro facial</TableHead>
                        <TableHead className="text-right">Ação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((student) => (
                        <TableRow key={student.studentId}>
                          <TableCell>
                            <p className="text-sm font-medium">{student.name}</p>
                            <StatusBadge status={student.enrollmentStatus} kind="enrollment" />
                          </TableCell>
                          <TableCell className="mono text-xs text-muted-foreground">
                            {student.enrollmentCode}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={ENROLLMENT_BADGE[student.facialEnrollmentStatus]}>
                                {ENROLLMENT_LABELS[student.facialEnrollmentStatus]}
                              </Badge>
                              {student.facialEnrollmentStatus === 'active' && student.templateCount > 0 && (
                                <span className="text-[11px] text-muted-foreground">
                                  {student.templateCount} {student.templateCount === 1 ? 'modelo' : 'modelos'}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => setSelected(student)}>
                              <Camera className="h-3.5 w-3.5" />
                              {actionLabel(student.facialEnrollmentStatus)}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                  <DataTablePagination
                    page={page}
                    pageSize={limit}
                    total={total}
                    onPageChange={setPage}
                    pageSizeOptions={[10, 20, 50]}
                    onPageSizeChange={handleLimitChange}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
