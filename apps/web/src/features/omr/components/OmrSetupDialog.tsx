import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  GraduationCap,
  RefreshCw,
  ScanLine,
  Users,
} from 'lucide-react'
import { SearchInput } from '../../../components/SearchInput'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { AssessmentDialog } from '../../academic/components/AssessmentDialog'
import { useClassAssessments, useCreateAssessment } from '../../academic/hooks/useAcademic'
import { useAcademicPeriods, useClass, useClasses } from '../../classes/hooks/useClasses'
import { useActiveAcademicYear } from '../../classes/hooks/useAcademicYears'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { useAllTeachers } from '../../teachers/hooks/useTeachers'
import { formatDateBR } from '../../../lib/format'
import { formatShiftLabel, PERIOD_TYPE_LABELS } from '../../../lib/labels'
import { toast } from '../../../lib/toast'
import { cn } from '../../../lib/utils'

export interface OmrReadingContext {
  classId: string
  className: string
  classShift: string
  periodId: string
  periodName: string
  assessmentId: string
  assessmentName: string
  subjectName: string | null
}

interface OmrSetupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialContext?: OmrReadingContext | null
  onComplete: (context: OmrReadingContext) => void
}

const STEPS = [
  { title: 'Turma', description: 'Quem será avaliado' },
  { title: 'Período e prova', description: 'O que será lido' },
] as const

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function formatWeight(value: string) {
  const weight = Number(value)
  if (!Number.isFinite(weight)) return value
  return weight.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function StateMessage({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center">
      <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground" aria-hidden="true">
        {icon}
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="max-w-sm text-xs text-muted-foreground">{description}</p>
      {action}
    </div>
  )
}

function LoadingRows({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="space-y-2" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-[68px] w-full rounded-xl" />
      ))}
    </div>
  )
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center"
    >
      <p className="text-sm text-destructive">{message}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw className="size-3.5" aria-hidden="true" />
        Tentar novamente
      </Button>
    </div>
  )
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-muted-foreground/30 bg-background',
      )}
    >
      {selected && <Check className="size-3.5" />}
    </span>
  )
}

const OPTION_CARD_CLASS =
  'flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-[border-color,background-color,box-shadow] has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30'

export function OmrSetupDialog({
  open,
  onOpenChange,
  initialContext,
  onComplete,
}: OmrSetupDialogProps) {
  const classesQuery = useClasses()
  const activeYearQuery = useActiveAcademicYear()
  const periodsQuery = useAcademicPeriods()
  const subjectsQuery = useSubjects()
  const allTeachersQuery = useAllTeachers()
  const createAssessment = useCreateAssessment()

  const [step, setStep] = useState(0)
  const [classQuery, setClassQuery] = useState('')
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedPeriodId, setSelectedPeriodId] = useState('')
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createSubjectId, setCreateSubjectId] = useState('')
  const [createTeacherId, setCreateTeacherId] = useState('')
  const [showHistory, setShowHistory] = useState(false)

  const classQueryDetail = useClass(selectedClassId)
  const assessmentsQuery = useClassAssessments(selectedClassId)

  useEffect(() => {
    if (!open) return
    setStep(0)
    setClassQuery('')
    setCreateOpen(false)
    setSelectedClassId(initialContext?.classId ?? '')
    setSelectedPeriodId(initialContext?.periodId ?? '')
    setSelectedAssessmentId(initialContext?.assessmentId ?? '')
  }, [open, initialContext])

  const sortedClasses = useMemo(
    () => [...(classesQuery.data ?? [])]
      .filter((item) => showHistory || !activeYearQuery.data || item.academicYearId === activeYearQuery.data.id)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [classesQuery.data, activeYearQuery.data, showHistory],
  )

  const filteredClasses = useMemo(() => {
    const query = normalizeText(classQuery)
    if (!query) return sortedClasses
    return sortedClasses.filter((item) =>
      [
        item.name,
        item.serie?.name ?? '',
        item.academicYear?.name ?? '',
        formatShiftLabel(item.shift),
      ].some((value) => normalizeText(value).includes(query)),
    )
  }, [sortedClasses, classQuery])

  const selectedClass = useMemo(
    () => sortedClasses.find((item) => item.id === selectedClassId) ?? null,
    [sortedClasses, selectedClassId],
  )

  const availablePeriods = useMemo(() => {
    const all = periodsQuery.data ?? []
    const byYear = selectedClass?.academicYearId
      ? all.filter((period) => period.academicYearId === selectedClass.academicYearId)
      : all
    return [...byYear].sort(
      (a, b) => a.order - b.order || a.startDate.localeCompare(b.startDate),
    )
  }, [periodsQuery.data, selectedClass])

  const selectedPeriod = useMemo(
    () => availablePeriods.find((period) => period.id === selectedPeriodId) ?? null,
    [availablePeriods, selectedPeriodId],
  )

  const periodAssessments = useMemo(() => {
    if (!selectedPeriodId) return []
    return [...(assessmentsQuery.data ?? [])]
      .filter((assessment) => assessment.academicPeriodId === selectedPeriodId)
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'))
  }, [assessmentsQuery.data, selectedPeriodId])

  const selectedAssessment = useMemo(
    () => periodAssessments.find((assessment) => assessment.id === selectedAssessmentId) ?? null,
    [periodAssessments, selectedAssessmentId],
  )

  const subjectNames = useMemo(
    () => new Map((subjectsQuery.data ?? []).map((subject) => [subject.id, subject.name])),
    [subjectsQuery.data],
  )

  const creationSubjects = useMemo(() => {
    const classSubjects = classQueryDetail.data?.subjects
    const source = classSubjects && classSubjects.length > 0 ? classSubjects : subjectsQuery.data ?? []
    return [...source]
      .map((subject) => ({ id: subject.id, name: subject.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [classQueryDetail.data?.subjects, subjectsQuery.data])

  const creationTeachers = useMemo(() => {
    const classTeachers = classQueryDetail.data?.teachers
    const source = classTeachers && classTeachers.length > 0
      ? classTeachers
      : (allTeachersQuery.data ?? []).map((teacher) => ({ id: teacher.id, name: teacher.name }))
    return [...source]
      .map((teacher) => ({ id: teacher.id, name: teacher.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [classQueryDetail.data?.teachers, allTeachersQuery.data])

  useEffect(() => {
    if (!createOpen) return
    if (creationSubjects.length > 0 && !creationSubjects.some((item) => item.id === createSubjectId)) {
      setCreateSubjectId(creationSubjects[0].id)
    }
  }, [createOpen, creationSubjects, createSubjectId])

  useEffect(() => {
    if (!createOpen) return
    if (creationTeachers.length > 0 && !creationTeachers.some((item) => item.id === createTeacherId)) {
      setCreateTeacherId(creationTeachers[0].id)
    }
  }, [createOpen, creationTeachers, createTeacherId])

  function openCreateDialog() {
    const currentSubjectId = selectedAssessment?.subjectId
    setCreateSubjectId(
      currentSubjectId && creationSubjects.some((item) => item.id === currentSubjectId)
        ? currentSubjectId
        : '',
    )
    setCreateTeacherId('')
    setCreateOpen(true)
  }

  function handleCreateAssessment(values: { name: string; weight: number }) {
    if (!selectedClassId || !selectedPeriodId) return
    createAssessment.mutate(
      {
        classId: selectedClassId,
        subjectId: createSubjectId,
        academicPeriodId: selectedPeriodId,
        ...(createTeacherId ? { teacherId: createTeacherId } : {}),
        name: values.name,
        weight: values.weight,
      },
      {
        onSuccess: (created) => {
          if (created?.id) setSelectedAssessmentId(created.id)
          setCreateOpen(false)
          toast.success('Avaliação criada')
        },
      },
    )
  }

  function validateCreateAssessment(): string | null {
    if (creationSubjects.length > 0 && !createSubjectId) {
      return 'Selecione a disciplina da avaliação.'
    }
    if (creationTeachers.length > 0 && !createTeacherId) {
      return 'Selecione o professor responsável.'
    }
    return null
  }

  function handleClassSelect(classId: string) {
    setSelectedClassId(classId)
    if (classId !== selectedClassId) {
      setSelectedPeriodId('')
      setSelectedAssessmentId('')
    }
  }

  function handlePeriodSelect(periodId: string) {
    setSelectedPeriodId(periodId)
    if (periodId !== selectedPeriodId) {
      setSelectedAssessmentId('')
    }
  }

  function handleFinish() {
    if (!selectedClass || !selectedPeriod || !selectedAssessment) return
    onComplete({
      classId: selectedClass.id,
      className: selectedClass.name,
      classShift: formatShiftLabel(selectedClass.shift),
      periodId: selectedPeriod.id,
      periodName: selectedPeriod.name,
      assessmentId: selectedAssessment.id,
      assessmentName: selectedAssessment.name,
      subjectName: subjectNames.get(selectedAssessment.subjectId) ?? null,
    })
  }

  const periodsEmptyTitle = 'Nenhum período letivo disponível'
  const periodsEmptyDescription = selectedClass?.academicYearId
    ? `Nenhum período cadastrado para ${selectedClass.academicYear?.name ?? 'o ano letivo desta turma'}. Configure os períodos em Acadêmico → Anos letivos e períodos.`
    : 'Configure os períodos letivos em Acadêmico → Anos letivos e períodos para continuar.'

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!overflow-clip flex h-[min(42rem,calc(100dvh-2rem))] flex-col gap-5 sm:max-w-2xl">
        <DialogHeader className="space-y-3">
          <div className="flex items-start gap-3 pr-8">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ScanLine className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Leitura de gabarito
              </p>
              <DialogTitle className="text-base font-semibold sm:text-lg">
                {step === 0 ? 'Selecione a turma' : 'Selecione o período e a prova'}
              </DialogTitle>
              <DialogDescription>
                {step === 0
                  ? 'Escolha a turma cujos gabaritos serão lidos. Você poderá alterar essa seleção depois.'
                  : 'Escolha o período e a avaliação correspondente. Em seguida você captura ou envia a imagem da folha.'}
              </DialogDescription>
            </div>
          </div>

          <ol
            aria-label="Etapas da configuração da leitura"
            className="flex items-center gap-2"
          >
            {STEPS.map((item, index) => {
              const isCurrent = step === index
              const isComplete = step > index
              const canOpen = index === 0 || selectedClass !== null
              return (
                <li key={item.title} className="flex min-w-0 flex-1 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { if (canOpen) setStep(index) }}
                    disabled={!canOpen}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={cn(
                      'flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3',
                      isCurrent
                        ? 'border-primary bg-primary/5 text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted/40',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold',
                        isCurrent || isComplete
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background',
                      )}
                    >
                      {isComplete ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold sm:text-sm">
                        {item.title}
                      </span>
                      <span className="hidden truncate text-[11px] font-normal text-muted-foreground sm:block">
                        {item.description}
                      </span>
                    </span>
                  </button>
                  {index < STEPS.length - 1 && (
                    <span aria-hidden="true" className="h-px w-4 shrink-0 bg-border sm:w-6" />
                  )}
                </li>
              )
            })}
          </ol>
        </DialogHeader>

        {step === 0 ? (
          <section className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1" aria-labelledby="omr-step-class-title">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 id="omr-step-class-title" className="text-sm font-semibold">
                  Qual turma será lida?
                </h3>
                <p className="text-xs text-muted-foreground">
                  Selecione a turma dona dos gabaritos.
                </p>
              </div>
              {!classesQuery.isLoading && !classesQuery.isError && sortedClasses.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {sortedClasses.length} {sortedClasses.length === 1 ? 'turma' : 'turmas'}
                </span>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowHistory((value) => !value)}>
                {showHistory ? 'Ocultar anos anteriores' : 'Consultar anos anteriores'}
              </Button>
            </div>

            {sortedClasses.length > 4 && (
              <SearchInput
                value={classQuery}
                onChange={setClassQuery}
                placeholder="Buscar por turma, série ou turno..."
              />
            )}

            {classesQuery.isLoading ? (
              <LoadingRows label="Carregando turmas" />
            ) : classesQuery.isError ? (
              <ErrorState
                message="Não foi possível carregar as turmas. Tente novamente."
                onRetry={() => void classesQuery.refetch()}
              />
            ) : sortedClasses.length === 0 ? (
              <StateMessage
                icon={<GraduationCap className="size-5" />}
                title="Nenhuma turma cadastrada"
                description="Cadastre turmas e alunos em Acadêmico → Turmas para começar a leitura de gabaritos."
              />
            ) : filteredClasses.length === 0 ? (
              <div className="rounded-xl border border-dashed px-4 py-7 text-center text-sm text-muted-foreground">
                Nenhuma turma encontrada para “{classQuery}”.
              </div>
            ) : (
              <div
                role="radiogroup"
                aria-labelledby="omr-step-class-title"
                className="grid max-h-[260px] gap-2 overflow-y-auto pr-1"
              >
                {filteredClasses.map((item) => {
                  const selected = selectedClassId === item.id
                  const students = item.studentCount ?? item.students?.length ?? 0
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        OPTION_CARD_CLASS,
                        selected
                          ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40',
                      )}
                    >
                      <input
                        type="radio"
                        name="omr-class"
                        value={item.id}
                        checked={selected}
                        onChange={() => handleClassSelect(item.id)}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-lg',
                          selected
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-primary/10 text-primary',
                        )}
                      >
                        <GraduationCap className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold">{item.name}</span>
                          {item.serie && (
                            <Badge variant="outline">{item.serie.name}</Badge>
                          )}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5" aria-hidden="true" />
                            {students} {students === 1 ? 'aluno' : 'alunos'}
                          </span>
                          <span>{formatShiftLabel(item.shift)}</span>
                          {item.academicYear && <span>{item.academicYear.name}</span>}
                        </span>
                      </span>
                      <SelectionIndicator selected={selected} />
                    </label>
                  )
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            {selectedClass && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <GraduationCap className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate font-semibold">{selectedClass.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {selectedClass.serie?.name ? `${selectedClass.serie.name} · ` : ''}
                    {formatShiftLabel(selectedClass.shift)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Trocar turma
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div>
                <h3 id="omr-step-period-title" className="text-sm font-semibold">
                  Período letivo
                </h3>
                <p className="text-xs text-muted-foreground">
                  Selecione o período em que a prova foi aplicada.
                </p>
              </div>

              {periodsQuery.isLoading ? (
                <LoadingRows label="Carregando períodos" rows={2} />
              ) : periodsQuery.isError ? (
                <ErrorState
                  message="Não foi possível carregar os períodos letivos. Tente novamente."
                  onRetry={() => void periodsQuery.refetch()}
                />
              ) : availablePeriods.length === 0 ? (
                <StateMessage
                  icon={<CalendarDays className="size-5" />}
                  title={periodsEmptyTitle}
                  description={periodsEmptyDescription}
                />
              ) : (
                <div
                  role="radiogroup"
                  aria-labelledby="omr-step-period-title"
                  className="grid max-h-[170px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2"
                >
                  {availablePeriods.map((period) => {
                    const selected = selectedPeriodId === period.id
                    return (
                      <label
                        key={period.id}
                        className={cn(
                          OPTION_CARD_CLASS,
                          selected
                            ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                            : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40',
                        )}
                      >
                        <input
                          type="radio"
                          name="omr-period"
                          value={period.id}
                          checked={selected}
                          onChange={() => handlePeriodSelect(period.id)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-lg',
                            selected
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-primary/10 text-primary',
                          )}
                        >
                          <CalendarDays className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold">{period.name}</span>
                            <Badge variant="outline">
                              {PERIOD_TYPE_LABELS[period.type] ?? period.type}
                            </Badge>
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {formatDateBR(period.startDate)} – {formatDateBR(period.endDate)}
                          </span>
                        </span>
                        <SelectionIndicator selected={selected} />
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 id="omr-step-assessment-title" className="text-sm font-semibold">
                    Prova ou avaliação
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {selectedPeriod
                      ? `Escolha a avaliação de ${selectedPeriod.name} que corresponde aos gabaritos.`
                      : 'Escolha um período acima para listar as avaliações.'}
                  </p>
                </div>
                {selectedPeriod && !assessmentsQuery.isLoading && !assessmentsQuery.isError && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {periodAssessments.length}{' '}
                      {periodAssessments.length === 1 ? 'avaliação' : 'avaliações'}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={openCreateDialog}
                    >
                      <ClipboardList className="size-3.5" aria-hidden="true" />
                      Nova avaliação
                    </Button>
                  </div>
                )}
              </div>

              {!selectedPeriod ? (
                <div className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-4 text-xs text-muted-foreground">
                  <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
                  As provas cadastradas para a turma aparecerão aqui depois que você selecionar o período.
                </div>
              ) : assessmentsQuery.isLoading ? (
                <LoadingRows label="Carregando avaliações" rows={2} />
              ) : assessmentsQuery.isError ? (
                <ErrorState
                  message="Não foi possível carregar as avaliações desta turma. Tente novamente."
                  onRetry={() => void assessmentsQuery.refetch()}
                />
              ) : periodAssessments.length === 0 ? (
                <StateMessage
                  icon={<ClipboardList className="size-5" />}
                  title="Nenhuma prova cadastrada neste período"
                  description={`Cadastre uma avaliação para esta turma em ${selectedPeriod.name} e tente novamente.`}
                  action={
                    <Button type="button" size="sm" className="mt-2" onClick={openCreateDialog}>
                      <ClipboardList className="size-3.5" aria-hidden="true" />
                      Criar avaliação
                    </Button>
                  }
                />
              ) : (
                <div
                  role="radiogroup"
                  aria-labelledby="omr-step-assessment-title"
                  className="grid max-h-[170px] gap-2 overflow-y-auto pr-1"
                >
                  {periodAssessments.map((assessment) => {
                    const selected = selectedAssessmentId === assessment.id
                    const subjectName = subjectNames.get(assessment.subjectId)
                    return (
                      <label
                        key={assessment.id}
                        className={cn(
                          OPTION_CARD_CLASS,
                          selected
                            ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                            : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40',
                        )}
                      >
                        <input
                          type="radio"
                          name="omr-assessment"
                          value={assessment.id}
                          checked={selected}
                          onChange={() => setSelectedAssessmentId(assessment.id)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-lg',
                            selected
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-primary/10 text-primary',
                          )}
                        >
                          <ClipboardList className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {assessment.name}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            {subjectName && <span>{subjectName}</span>}
                            <span>Peso {formatWeight(assessment.weight)}</span>
                          </span>
                        </span>
                        <SelectionIndicator selected={selected} />
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        <DialogFooter className="gap-2 border-t pt-4 sm:items-center">
          <p className="mr-auto hidden text-xs text-muted-foreground sm:block">
            Etapa {step + 1} de {STEPS.length}
          </p>
          {step === 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep(0)}
              disabled={classesQuery.isLoading}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Voltar
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {step === 0 ? (
            <Button
              type="button"
              onClick={() => { if (selectedClass) setStep(1) }}
              disabled={!selectedClass}
            >
              Continuar
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleFinish}
              disabled={
                !selectedClass
                || !selectedPeriod
                || !selectedAssessment
                || assessmentsQuery.isLoading
              }
            >
              <ScanLine className="size-4" aria-hidden="true" />
              Iniciar leitura
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {selectedPeriod && (
      <AssessmentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        periodName={selectedPeriod.name}
        assessment={null}
        calculationMethod="simple"
        isPending={createAssessment.isPending}
        onSubmit={handleCreateAssessment}
        validate={validateCreateAssessment}
        headerFields={
          <div className="space-y-3">
            {creationSubjects.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="quick-assessment-subject">Disciplina</Label>
                <Select
                  value={createSubjectId}
                  onValueChange={(value) => { if (value) setCreateSubjectId(value) }}
                  items={creationSubjects.map((subject) => ({
                    value: subject.id,
                    label: subject.name,
                  }))}
                >
                  <SelectTrigger id="quick-assessment-subject" className="w-full">
                    <SelectValue placeholder="Selecione a disciplina" />
                  </SelectTrigger>
                  <SelectContent>
                    {creationSubjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {creationTeachers.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="quick-assessment-teacher">Professor responsável</Label>
                <Select
                  value={createTeacherId}
                  onValueChange={(value) => { if (value) setCreateTeacherId(value) }}
                  items={creationTeachers.map((teacher) => ({
                    value: teacher.id,
                    label: teacher.name,
                  }))}
                >
                  <SelectTrigger id="quick-assessment-teacher" className="w-full">
                    <SelectValue placeholder="Selecione o professor" />
                  </SelectTrigger>
                  <SelectContent>
                    {creationTeachers.map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        }
      />
    )}
    </>
  )
}
