import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router'
import { BookOpen, Users } from 'lucide-react'
import { useClasses, useClass, useAcademicPeriods } from '../../classes/hooks/useClasses'
import { useClassGrades } from '../hooks/useAcademic'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { useAllTeachers } from '../../teachers/hooks/useTeachers'
import { useActiveAcademicYear } from '../../classes/hooks/useAcademicYears'
import { GradeGrid } from '../components/GradeGrid'
import { Label } from '../../../components/ui/label'
import { buttonVariants } from '../../../components/ui/button'
import { Card, CardContent } from '../../../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { EmptyState } from '../../../components/EmptyState'
import { formatShiftLabel } from '../../../lib/labels'

export function GradesPage() {
  const { data: classes } = useClasses()
  const { data: activeYear } = useActiveAcademicYear()
  const { data: subjects } = useSubjects()
  const { data: allTeachers } = useAllTeachers()
  const { data: allPeriods } = useAcademicPeriods()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedClassId = searchParams.get('class') ?? ''
  const selectedSubjectId = searchParams.get('subject') ?? ''
  const showHistory = searchParams.get('history') === 'true'
  const { data: grades = [], isLoading: loadingGrades } = useClassGrades(selectedClassId)
  const { data: selectedClass, isLoading: loadingClass } = useClass(selectedClassId)
  const [teacherId, setTeacherId] = useState('')

  const updateParams = (updates: Record<string, string>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  const sortedClasses = useMemo(
    () => [...(classes ?? [])]
      .filter((item) => showHistory || !activeYear || item.academicYearId === activeYear.id)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [classes, activeYear, showHistory],
  )
  const sortedSubjects = useMemo(
    () => [...(subjects ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [subjects],
  )

  const classTeachers = useMemo(
    () => (selectedClass?.teachers ?? []).map((teacher) => ({ id: teacher.id, name: teacher.name })),
    [selectedClass?.teachers],
  )
  const teacherOptions = useMemo(() => {
    if (classTeachers.length > 0) return classTeachers
    return (allTeachers ?? []).map((teacher) => ({ id: teacher.id, name: teacher.name }))
  }, [classTeachers, allTeachers])

  useEffect(() => {
    if (teacherOptions.length === 0) {
      setTeacherId('')
      return
    }
    if (!teacherOptions.some((teacher) => teacher.id === teacherId)) {
      setTeacherId(teacherOptions[0].id)
    }
  }, [teacherOptions, teacherId])

  const periods = useMemo(() => {
    const all = allPeriods ?? []
    const filtered = selectedClass?.academicYearId
      ? all.filter((period) => period.academicYearId === selectedClass.academicYearId)
      : all
    return [...filtered].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'))
  }, [allPeriods, selectedClass?.academicYearId])

  const students = useMemo(
    () => [...(selectedClass?.students ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [selectedClass?.students],
  )

  const hasSelection = !!selectedClassId && !!selectedSubjectId

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Notas</h1>
        <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={() => updateParams({ history: showHistory ? '' : 'true' })}>
          {showHistory ? 'Ocultar anos anteriores' : 'Consultar anos anteriores'}
        </button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="grades-class" className="text-xs text-muted-foreground">Turma</Label>
            <Select
              value={selectedClassId}
              onValueChange={(v) => updateParams({ class: v ?? '', subject: '', page: '' })}
              items={sortedClasses.map((c) => ({
                value: c.id,
                label: `${c.name} — ${c.serie?.name ?? formatShiftLabel(c.shift)}${c.academicYear ? ` (${c.academicYear.name})` : ''}`,
              }))}
            >
              <SelectTrigger id="grades-class" className="w-full min-w-0"><SelectValue placeholder="Selecione a turma" /></SelectTrigger>
              <SelectContent>
                {sortedClasses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} — {c.serie?.name ?? formatShiftLabel(c.shift)}{c.academicYear ? ` (${c.academicYear.name})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="grades-subject" className="text-xs text-muted-foreground">Disciplina</Label>
            <Select
              value={selectedSubjectId}
              onValueChange={(v) => updateParams({ subject: v ?? '', page: '' })}
              items={sortedSubjects.map((s) => ({ value: s.id, label: s.name }))}
            >
              <SelectTrigger id="grades-subject" className="w-full min-w-0"><SelectValue placeholder="Selecione a disciplina" /></SelectTrigger>
              <SelectContent>
                {sortedSubjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="grades-teacher" className="text-xs text-muted-foreground">Professor responsável</Label>
            <Select
              value={teacherId}
              onValueChange={(v) => setTeacherId(v ?? '')}
              items={teacherOptions.map((t) => ({ value: t.id, label: t.name }))}
            >
              <SelectTrigger id="grades-teacher" className="w-full min-w-0"><SelectValue placeholder="Selecione o professor" /></SelectTrigger>
              <SelectContent>
                {teacherOptions.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {!selectedClassId && (
        <EmptyState
          icon={BookOpen}
          title={classes && classes.length === 0 ? 'Nenhuma turma cadastrada' : 'Selecione uma turma'}
          description={
            classes && classes.length === 0
              ? 'Para lançar notas e criar avaliações, cadastre primeiro as turmas e vincule os alunos.'
              : 'Escolha uma turma e uma disciplina acima para lançar notas e gerenciar avaliações.'
          }
          action={
            classes && classes.length === 0 ? (
              <Link to="/classes" className={buttonVariants({ size: 'sm' })}>
                Ir para Turmas
              </Link>
            ) : undefined
          }
        />
      )}

      {selectedClassId && !selectedSubjectId && (
        <EmptyState
          icon={BookOpen}
          title="Selecione a disciplina"
          description="Escolha a disciplina para visualizar e lançar as notas por avaliação e período."
        />
      )}

      {hasSelection && loadingClass && (
        <Card>
          <CardContent className="space-y-3 p-6">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </CardContent>
        </Card>
      )}

      {hasSelection && !loadingClass && students.length === 0 && (
        <EmptyState
          icon={Users}
          title="Nenhum aluno na turma"
          description="Esta turma ainda não possui alunos vinculados."
        />
      )}

      {hasSelection && !loadingClass && students.length > 0 && (
        <Card>
          <CardContent className="pt-5">
            {teacherOptions.length === 0 && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                Nenhum professor cadastrado nesta escola. Cadastre um professor para poder criar avaliações e lançar notas.
              </div>
            )}
            {loadingGrades ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
              </div>
            ) : (
              <GradeGrid
                classId={selectedClassId}
                subjectId={selectedSubjectId}
                teacherId={teacherId || undefined}
                students={students}
                periods={periods}
                grades={grades}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
