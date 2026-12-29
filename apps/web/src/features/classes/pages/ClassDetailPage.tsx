import { useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { CalendarClock } from 'lucide-react'
import { useClass } from '../hooks/useClasses'
import { useTimetableSlots } from '../../timetable/hooks/useTimetable'
import { useClassPeriods } from '../hooks/useClasses'
import { WeekGrid } from '../../timetable/components/WeekGrid'
import { Breadcrumbs } from '../../../components/Breadcrumbs'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { formatShiftLabel } from '../../../lib/labels'

const STUDENTS_PER_PAGE = 7

export function ClassDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [studentPage, setStudentPage] = useState(1)
  const { data: schoolClass, isLoading } = useClass(id!)
  const { data: slots = [], isLoading: slotsLoading } = useTimetableSlots(id!)
  const { data: classPeriods = [] } = useClassPeriods()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!schoolClass) {
    return <p className="text-sm text-destructive">Turma não encontrada</p>
  }

  const students = [...(schoolClass.students ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const currentStudentPage = Math.min(studentPage, Math.max(1, Math.ceil(students.length / STUDENTS_PER_PAGE)))
  const pageStudents = students.slice((currentStudentPage - 1) * STUDENTS_PER_PAGE, currentStudentPage * STUDENTS_PER_PAGE)

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Acadêmico', to: '/' },
          { label: 'Turmas', to: '/structure/classes' },
          { label: schoolClass.name },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <h1
            className="font-bold truncate"
            style={{ fontSize: 20, color: 'hsl(var(--primary))', letterSpacing: '-0.01em' }}
          >
            {schoolClass.name}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {schoolClass.serie?.name ?? '—'} · {formatShiftLabel(schoolClass.shift)}
            {schoolClass.academicYear ? ` · ${schoolClass.academicYear.name}` : ''}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => navigate(`/classes/${id}/timetable`)}>
          <CalendarClock className="h-4 w-4 mr-1" />
          Grade Horária
        </Button>
      </div>

      {/* Calendário Semanal */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Grade Horária Semanal</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <WeekGrid slots={slots} classPeriods={classPeriods} loading={slotsLoading} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Alunos da turma</CardTitle>
          <p className="text-sm text-muted-foreground">
            {students.length} {students.length === 1 ? 'aluno matriculado' : 'alunos matriculados'} · numerados por ordem alfabética
          </p>
        </CardHeader>
        <CardContent className="space-y-2">
          {students.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum aluno matriculado nesta turma.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16 text-center">Nº</TableHead>
                      <TableHead>Aluno</TableHead>
                      <TableHead>Código de matrícula</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="text-center font-mono text-sm tabular-nums text-muted-foreground">
                          {String(student.studentNumber).padStart(2, '0')}
                        </TableCell>
                        <TableCell className="font-medium">{student.name}</TableCell>
                        <TableCell>{student.enrollmentCode || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <DataTablePagination
                page={currentStudentPage}
                pageSize={STUDENTS_PER_PAGE}
                total={students.length}
                onPageChange={setStudentPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
