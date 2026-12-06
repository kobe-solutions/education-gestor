import { useState, useRef, useMemo } from 'react'
import { GripVertical, Plus, X, ChevronDown, ChevronUp, Zap, ArrowLeft, TriangleAlert } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { PageHead } from '../../../components/PageHead'
import { useAllTeachers } from '../../teachers/hooks/useTeachers'
import { useClasses, useClassPeriods } from '../../classes/hooks/useClasses'
import { useAcademicYears } from '../../classes/hooks/useAcademicYears'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import {
  useAllTimetableSlots,
  useCreateTimetableSlotsBatch,
  useDeleteTimetableSlot,
  WEEK_DAY_LABELS,
  WEEK_DAYS_ORDER,
} from '../../timetable/hooks/useTimetable'
import type { TimetableSlot } from '../../timetable/hooks/useTimetable'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { computeConflictingSlotIds, findSelectedPeriodOverlaps, findSlotConflicts } from '../lib/conflicts'
import { toast } from '../../../lib/toast'
import { Button } from '../../../components/ui/button'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { SearchInput } from '../../../components/SearchInput'
import { Checkbox } from '../../../components/ui/checkbox'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../../../components/ui/dialog'

// ─── Utilidades ───────────────────────────────────────────────────────────────

const TEACHER_COLORS = [
  { bg: 'bg-blue-500', light: 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300', ring: 'ring-blue-400' },
  { bg: 'bg-violet-500', light: 'bg-violet-500/10 border-violet-500/30 text-violet-700 dark:text-violet-300', ring: 'ring-violet-400' },
  { bg: 'bg-emerald-500', light: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300', ring: 'ring-emerald-400' },
  { bg: 'bg-orange-500', light: 'bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-300', ring: 'ring-orange-400' },
  { bg: 'bg-pink-500', light: 'bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-300', ring: 'ring-pink-400' },
  { bg: 'bg-teal-500', light: 'bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-300', ring: 'ring-teal-400' },
  { bg: 'bg-red-500', light: 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300', ring: 'ring-red-400' },
  { bg: 'bg-indigo-500', light: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300', ring: 'ring-indigo-400' },
  { bg: 'bg-amber-500', light: 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300', ring: 'ring-amber-400' },
  { bg: 'bg-cyan-500', light: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-300', ring: 'ring-cyan-400' },
]

function teacherColorIndex(name: string) {
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff
  return Math.abs(hash) % TEACHER_COLORS.length
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

import { formatShiftLabel, SHIFT_BADGE_CLASSES } from '../../../lib/labels'

// ─── Tipos ─────────────────────────────────────────────────────────────────

interface AssignTarget {
  classId: string
  teacherId?: string
  teacherName?: string
}

// ─── Componente: Teacher Card (sidebar) ───────────────────────────────────────

interface TeacherCardProps {
  teacher: { id: string; name: string; position: string | null; subjects: { id: string; name: string }[] }
  colorIdx: number
  assignmentCount: number
  isSelected: boolean
  onSelect: () => void
}

function TeacherCard({ teacher, colorIdx, assignmentCount, isSelected, onSelect }: TeacherCardProps) {
  const color = TEACHER_COLORS[colorIdx]

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'copy'
        e.dataTransfer.setData('teacherId', teacher.id)
        e.dataTransfer.setData('teacherName', teacher.name)
        const rect = e.currentTarget.getBoundingClientRect()
        e.dataTransfer.setDragImage(
          e.currentTarget,
          Math.min(rect.width / 2, 120),
          Math.min(rect.height / 2, 24),
        )
      }}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      className={[
        'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 cursor-grab active:cursor-grabbing transition-all duration-150 select-none [&>*]:pointer-events-none',
        isSelected
          ? `border-2 ${color.ring} ring-2 ring-offset-1 bg-card shadow-md`
          : 'border-border bg-card hover:shadow-sm hover:border-muted-foreground/30',
      ].join(' ')}
    >
      <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
      <div className={`h-9 w-9 rounded-full ${color.bg} flex items-center justify-center shrink-0 shadow-sm`}>
        <span className="text-xs font-bold text-white">{initials(teacher.name)}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate leading-tight">{teacher.name}</p>
        <p className="text-[11px] text-muted-foreground truncate" title={teacher.subjects.map((subject) => subject.name).join(', ') || undefined}>
          {teacher.subjects.length > 0 ? teacher.subjects.map((subject) => subject.name).join(', ') : 'Nenhuma disciplina'}
        </p>
      </div>
      {assignmentCount > 0 && (
        <span className="shrink-0 text-[10px] font-semibold bg-muted text-muted-foreground rounded-full px-1.5 py-0.5">
          {assignmentCount}
        </span>
      )}
      {isSelected && (
        <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-primary flex items-center justify-center">
          <Zap className="h-2.5 w-2.5 text-white fill-white" />
        </span>
      )}
    </div>
  )
}

// ─── Componente: Slot pill ─────────────────────────────────────────────────

interface SlotPillProps {
  slot: TimetableSlot
  colorIdx: number
  orderLabel: string
  conflicting?: boolean
  onRemove: () => void
}

function SlotPill({ slot, colorIdx, orderLabel, conflicting = false, onRemove }: SlotPillProps) {
  const color = TEACHER_COLORS[colorIdx]
  const [showTeacher, setShowTeacher] = useState(false)

  return (
    <div className={`group relative flex items-start gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${color.light}`}>
      <div className={`mt-0.5 h-5 w-5 rounded-full ${color.bg} flex items-center justify-center shrink-0`}>
        <span className="text-[9px] font-bold text-white">{initials(slot.teacher.name)}</span>
      </div>
      <button
        type="button"
        onClick={() => setShowTeacher((value) => !value)}
        aria-expanded={showTeacher}
        aria-label={showTeacher ? `Ocultar professor de ${slot.subject.name}` : `Mostrar professor de ${slot.subject.name}`}
        className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current"
      >
        <span className="flex items-center gap-1">
          <span className="shrink-0 rounded bg-background/70 px-1 text-[9px] font-semibold tracking-wide">{orderLabel}</span>
          {conflicting && (
            <TriangleAlert
              className="h-3 w-3 shrink-0 text-red-500"
              aria-label="Conflito de horário"
              data-tooltip="Este professor já está alocado em outro horário sobreposto"
            />
          )}
          {showTeacher ? (
            <ChevronUp className="ml-auto h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
          ) : (
            <ChevronDown className="ml-auto h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
          )}
        </span>
        <span className="mt-0.5 block line-clamp-2 break-words leading-tight" style={{ maxWidth: 150 }}>{slot.subject.name}</span>
        {showTeacher && (
          <span className="mt-0.5 block break-words text-[10px] font-normal leading-tight opacity-80">{slot.teacher.name}</span>
        )}
        <span className="block text-[10px] font-normal opacity-70">{slot.classPeriod.startTime}–{slot.classPeriod.endTime}</span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="mt-0.5 shrink-0 h-5 w-5 opacity-100 transition-opacity hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100"
        onClick={onRemove}
        aria-label={`Remover aula de ${slot.subject.name}`}
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </Button>
    </div>
  )
}

// ─── Componente: Day Column ─────────────────────────────────────────────────

interface DayColumnProps {
  day: string
  schoolClass: { id: string; name: string; shift: string; serie: { name: string } | null; academicYearId: string | null }
  slots: TimetableSlot[]
  selectedTeacher: { id: string; name: string } | null
  teacherColorMap: Record<string, number>
  conflictingSlotIds: Set<string>
  onDrop: (classId: string, teacherId: string, teacherName: string, day: string) => void
  onClickAdd: (classId: string, prefillTeacherId?: string, prefillTeacherName?: string, day?: string) => void
  onDeleteSlot: (slotId: string, classId: string) => void
}

function DayColumn({
  day, schoolClass, slots, selectedTeacher, teacherColorMap, conflictingSlotIds,
  onDrop, onClickAdd, onDeleteSlot,
}: DayColumnProps) {
  const [dragOver, setDragOver] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [justReceived, setJustReceived] = useState(false)
  const dragCounter = useRef(0)

  function triggerReceiveAnimation() {
    setJustReceived(true)
    setTimeout(() => setJustReceived(false), 500)
  }

  const shiftKey = schoolClass.shift.toLowerCase()
  const shiftLabel = formatShiftLabel(schoolClass.shift)
  const shiftBadge = SHIFT_BADGE_CLASSES[shiftKey] ?? 'bg-muted text-muted-foreground border-border'

  const sortedSlots = [...slots].sort((a, b) => {
    const orderDiff = (a.classPeriod.order ?? 0) - (b.classPeriod.order ?? 0)
    if (orderDiff !== 0) return orderDiff
    return a.classPeriod.startTime.localeCompare(b.classPeriod.startTime)
  })

  return (
    <div
      className={[
        'flex min-h-[28rem] flex-col rounded-2xl border-2 transition-all duration-150',
        justReceived
          ? 'animate-card-receive border-border bg-muted/20'
          : dragOver
            ? 'border-primary bg-primary/5 shadow-lg shadow-primary/20 scale-[1.02]'
            : 'border-border bg-muted/20',
      ].join(' ')}
      onDragOver={(e) => e.preventDefault()}
      onDragEnter={(e) => {
        e.preventDefault()
        dragCounter.current++
        setDragOver(true)
      }}
      onDragLeave={() => {
        dragCounter.current--
        if (dragCounter.current === 0) setDragOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        dragCounter.current = 0
        setDragOver(false)
        const teacherId = e.dataTransfer.getData('teacherId')
        const teacherName = e.dataTransfer.getData('teacherName')
        if (teacherId) {
          onDrop(schoolClass.id, teacherId, teacherName, day)
          triggerReceiveAnimation()
        }
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between p-3 pb-2">
        <div className="flex-1 min-w-0">
          <p className="whitespace-nowrap font-semibold text-sm">{WEEK_DAY_LABELS[day]}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] text-muted-foreground">{schoolClass.name}</span>
            <span className={`text-[10px] border rounded px-1.5 py-0.5 font-medium ${shiftBadge}`}>{shiftLabel}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 ml-2">
          <span className="text-[10px] text-muted-foreground font-medium">{slots.length} aulas</span>
          <Button variant="ghost" size="icon" aria-label={collapsed ? 'Expandir dia' : 'Recolher dia'} className="h-6 w-6 text-muted-foreground hover:text-foreground" onClick={() => setCollapsed((v) => !v)}>
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Drop zone hint */}
      {dragOver && (
        <div className="mx-3 mb-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/10 py-3 text-center">
          <p className="text-xs font-medium text-primary">Soltar aqui</p>
        </div>
      )}

      {/* Slots for this day */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto px-3 pb-2 space-y-2 max-h-[32rem]">
          {slots.length === 0 ? (
            <p className="text-[11px] text-muted-foreground text-center py-4">Nenhuma aula alocada</p>
          ) : (
            sortedSlots.map((slot, index) => (
              <SlotPill
                key={slot.id}
                slot={slot}
                colorIdx={teacherColorMap[slot.teacherId] ?? 0}
                orderLabel={`${slot.classPeriod.order || index + 1}ª aula`}
                conflicting={conflictingSlotIds.has(slot.id)}
                onRemove={() => onDeleteSlot(slot.id, slot.classId)}
              />
            ))
          )}
        </div>
      )}

      {/* Footer: Add button */}
      <div className="p-3 pt-1">
        <Button
          variant="outline"
          size="sm"
          className={[
            'w-full justify-center gap-1.5 py-2 text-xs font-medium border-dashed transition-all',
            selectedTeacher
              ? 'border-primary text-primary hover:bg-primary/10'
              : 'border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground',
          ].join(' ')}
          onClick={() =>
            selectedTeacher
              ? onClickAdd(schoolClass.id, selectedTeacher.id, selectedTeacher.name, day)
              : onClickAdd(schoolClass.id, undefined, undefined, day)
          }
        >
          <Plus className="h-3.5 w-3.5" />
          {selectedTeacher ? `Alocar ${selectedTeacher.name.split(' ')[0]}` : 'Adicionar aula'}
        </Button>
      </div>
    </div>
  )
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export function SchedulingPage() {
  const { data: teachers = [] } = useAllTeachers()
  const { data: classes = [] } = useClasses()
  const { data: allSlots = [] } = useAllTimetableSlots()
  const { data: academicYears = [] } = useAcademicYears()
  const { data: classPeriods = [] } = useClassPeriods()
  const { data: subjects = [] } = useSubjects()

  const activeYear = academicYears.find((y) => y.status === 'active')

  const createSlotsBatch = useCreateTimetableSlotsBatch()
  const deleteSlotMutation = useDeleteTimetableSlot()

  const deleteSlotApiMutation = useApiMutation({
    mutationFn: (id: string) => deleteSlotMutation.mutateAsync(id),
    successMessage: 'Aula removida',
    errorMessage: 'Erro ao remover',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const teacherSearch = searchParams.get('teacher') ?? ''
  const selectedClassId = searchParams.get('classId') ?? ''
  const selectedTeacherId = searchParams.get('teacherId')
  const selectedTeacher: { id: string; name: string } | null = selectedTeacherId
    ? (() => { const t = teachers.find((t) => t.id === selectedTeacherId); return t ? { id: t.id, name: t.name } : null })()
    : null
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  // Form state
  const [selectedDays, setSelectedDays] = useState<string[]>([])
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([])
  const [formSubject, setFormSubject] = useState('')
  const [formTeacher, setFormTeacher] = useState('')

  // Build color map (teacher id → color index)
  const teacherColorMap = Object.fromEntries(
    teachers.map((t, i) => [t.id, teacherColorIndex(t.name)])
  )

  // Count assignments per teacher
  const teacherAssignmentCount = Object.fromEntries(
    teachers.map((t) => [t.id, allSlots.filter((s) => s.teacherId === t.id).length])
  )

  // Conflitos de horário entre slots existentes (mesmo professor, mesmo dia, horário sobreposto)
  const conflictingSlotIds = useMemo(
    () => computeConflictingSlotIds(allSlots, classPeriods),
    [allSlots, classPeriods],
  )

  const filteredTeachers = teachers.filter((t) =>
    t.name.toLowerCase().includes(teacherSearch.toLowerCase())
  )

  const selectedClass = classes.find((schoolClass) => schoolClass.id === selectedClassId) ?? null

  function openAssignForm(classId: string, teacherId?: string, teacherName?: string, day?: string) {
    const targetTeacherId = teacherId ?? selectedTeacher?.id ?? ''
    const teacherObj = teachers.find((t) => t.id === targetTeacherId)
    setAssignTarget({ classId, teacherId, teacherName })
    setFormTeacher(targetTeacherId)
    setSelectedDays(day ? [day] : [])
    setSelectedPeriods([])
    setFormSubject(teacherObj?.subjects.length === 1 ? teacherObj.subjects[0].id : '')
  }

  const selectedFormTeacher = useMemo(
    () => teachers.find((t) => t.id === formTeacher) ?? null,
    [teachers, formTeacher],
  )

  const availableSubjects = useMemo(
    () => (selectedFormTeacher ? selectedFormTeacher.subjects : subjects),
    [selectedFormTeacher, subjects],
  )

  function isTeacherUnavailableForSelection(teacher: { availableDays?: string[] }) {
    const availableDays = teacher.availableDays ?? []
    if (availableDays.length === 0 || selectedDays.length === 0) return false
    return selectedDays.every((day) => !availableDays.includes(day))
  }

  const unavailableSelectedDays = selectedFormTeacher && (selectedFormTeacher.availableDays?.length ?? 0) > 0
    ? selectedDays.filter((day) => !selectedFormTeacher.availableDays?.includes(day))
    : []

  function handleDrop(classId: string, teacherId: string, teacherName: string, day: string) {
    openAssignForm(classId, teacherId, teacherName, day)
  }

  async function handleAssign() {
    if (!assignTarget || !formTeacher || !formSubject || selectedDays.length === 0 || selectedPeriods.length === 0 || !activeYear) {
      return
    }

    createSlotsBatch.mutate({
      classId: assignTarget.classId,
      teacherId: formTeacher,
      subjectId: formSubject,
      academicYearId: activeYear.id,
      weekDays: selectedDays,
      classPeriodIds: selectedPeriods,
    }, {
      onSuccess: ({ created }) => {
        toast.success(`${created} ${created === 1 ? 'aula alocada' : 'aulas alocadas'} com sucesso.`)
        setAssignTarget(null)
      },
    })
  }

  function handleDeleteSlot(slotId: string, _classId: string) {
    setDeleteTarget(slotId)
  }

  const assignConflicts = useMemo(() => {
    const existingConflicts = !assignTarget || !formTeacher ? [] : selectedDays.flatMap((day) => selectedPeriods.flatMap((periodId) => {
      const period = classPeriods.find((item) => item.id === periodId)
      const conflicts = findSlotConflicts(allSlots, classPeriods, {
        teacherId: formTeacher,
        classId: assignTarget?.classId ?? '',
        weekDay: day,
        classPeriodId: periodId,
      })
      if (!period || conflicts.length === 0) return []
      const classNames = conflicts.map((slot) => classes.find((item) => item.id === slot.classId)?.name ?? 'outra turma')
      return [{ day, period: period.name, classNames: [...new Set(classNames)] }]
    }))
    const overlapsWithinSelection = findSelectedPeriodOverlaps(selectedDays, selectedPeriods, classPeriods)
      .map(({ weekDay, periodNames }) => ({ day: weekDay, period: `${periodNames.join(' e ')} (horários sobrepostos)`, classNames: ['aulas selecionadas'] }))
    return [...existingConflicts, ...overlapsWithinSelection]
  }, [allSlots, classPeriods, assignTarget, formTeacher, selectedDays, selectedPeriods, classes])

  const hasAssignConflict = assignConflicts.length > 0

  return (
    <div className="flex flex-col gap-4 min-h-0 lg:h-[calc(100vh-var(--header-h)-2rem)]">
      <PageHead
        title="Locação de Aulas"
        subtitle="Monte a grade horária — arraste o professor ou selecione e toque no + da turma"
      />

      <div className="flex flex-col lg:flex-row flex-1 gap-4 overflow-hidden min-h-0">

      {/* ── Sidebar: Professores ──────────────────────────────────────────── */}
      <aside className="flex flex-col gap-3 w-full lg:w-72 shrink-0">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))', letterSpacing: '0.06em' }}>Professores</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'hsl(var(--muted-foreground) / 0.6)' }}>
              Arraste ou toque para selecionar
            </p>
        </div>

        <div className="relative">
          <SearchInput
            value={teacherSearch}
            onChange={(v) => setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!v) next.delete('teacher'); else next.set('teacher', v); return next })}
            placeholder="Buscar professor..."
            className="h-8 text-sm"
          />
        </div>

        {selectedTeacher && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-primary/10 border border-primary/30 px-3 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <Zap className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate text-xs font-medium text-primary">
                {selectedTeacher.name.split(' ')[0]} selecionado
              </span>
            </div>
            <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 text-primary hover:opacity-70" onClick={() => setSearchParams((prev) => { const next = new URLSearchParams(prev); next.delete('teacherId'); return next })}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {filteredTeachers.length === 0 && (
            <div className="text-center py-8 space-y-2">
              <p className="text-xs text-muted-foreground">
                {teachers.length === 0
                  ? 'Nenhum professor cadastrado nesta escola.'
                  : 'Nenhum professor encontrado'}
              </p>
              {teachers.length === 0 && (
                <Link
                  to="/teachers/new"
                  className="inline-block text-xs font-medium text-primary underline underline-offset-2"
                >
                  Cadastrar professor
                </Link>
              )}
            </div>
          )}
          {filteredTeachers.map((teacher) => (
            <TeacherCard
              key={teacher.id}
              teacher={teacher}
              colorIdx={teacherColorMap[teacher.id] ?? 0}
              assignmentCount={teacherAssignmentCount[teacher.id] ?? 0}
              isSelected={selectedTeacher?.id === teacher.id}
              onSelect={() =>
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev)
                  if (prev.get('teacherId') === teacher.id) next.delete('teacherId')
                  else next.set('teacherId', teacher.id)
                  return next
                })
              }
            />
          ))}
        </div>

        <div className="pt-2 border-t">
          <p className="text-[10px] text-muted-foreground">
            <span className="font-medium">{teachers.length}</span> professores ·{' '}
            <span className="font-medium">{allSlots.length}</span> aulas alocadas
          </p>
        </div>
      </aside>

      {/* ── Main: Kanban dos dias da turma selecionada ───────────────────── */}
      <div className="flex flex-col flex-1 min-w-0 gap-3 overflow-hidden">
        <div className="flex flex-col gap-3 shrink-0 rounded-xl border bg-card/70 p-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Turma selecionada</p>
            <p className="text-[11px] mt-0.5 text-muted-foreground/70">Escolha uma turma para organizar a semana por dia.</p>
          </div>
          <Select
            value={selectedClassId}
            onValueChange={(value) => setSearchParams((prev) => {
              const next = new URLSearchParams(prev)
              if (!value) next.delete('classId')
              else next.set('classId', value)
              return next
            })}
            items={classes.map((schoolClass) => ({ value: schoolClass.id, label: schoolClass.name }))}
          >
            <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Selecione uma turma" /></SelectTrigger>
            <SelectContent>
              {classes.map((schoolClass) => (
                <SelectItem key={schoolClass.id} value={schoolClass.id}>
                  {schoolClass.name}{schoolClass.serie ? ` · ${schoolClass.serie.name}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!selectedClass ? (
          <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed bg-muted/10">
            <div className="text-center">
              <p className="text-sm font-medium">Selecione uma turma para começar</p>
              <p className="mt-1 text-xs text-muted-foreground">Os dias da semana aparecerão aqui como colunas.</p>
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden pb-4">
            <div className="grid min-w-[65rem] grid-cols-[repeat(5,minmax(13rem,1fr))] gap-3">
              {WEEK_DAYS_ORDER.map((day) => (
                <DayColumn
                  key={day}
                  day={day}
                  schoolClass={selectedClass}
                  slots={allSlots.filter((slot) => slot.classId === selectedClass.id && slot.weekDay === day)}
                  selectedTeacher={selectedTeacher}
                  teacherColorMap={teacherColorMap}
                  conflictingSlotIds={conflictingSlotIds}
                  onDrop={handleDrop}
                  onClickAdd={openAssignForm}
                  onDeleteSlot={handleDeleteSlot}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      </div>{/* fim do flex wrapper */}

      {/* ── Dialog: Alocar aula ───────────────────────────────────────────── */}
      <Dialog open={!!assignTarget} onOpenChange={(v) => !v && setAssignTarget(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Alocar aulas
              {assignTarget && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  → {classes.find((c) => c.id === assignTarget.classId)?.name}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            <fieldset className="space-y-2 rounded-lg border p-3">
              <legend className="px-1 text-sm font-semibold">1. Escolha os dias</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {WEEK_DAYS_ORDER.map((day) => (
                  <label key={day} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/40">
                    <Checkbox checked={selectedDays.includes(day)} onCheckedChange={(checked) => setSelectedDays((current) => checked === true ? [...current, day] : current.filter((item) => item !== day))} />
                    {WEEK_DAY_LABELS[day]}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-2 rounded-lg border p-3">
              <legend className="px-1 text-sm font-semibold">2. Escolha as aulas</legend>
              <p className="text-xs text-muted-foreground">Marque os tempos em que a turma terá aula.</p>
              {classPeriods.length === 0 ? <p className="text-sm text-destructive">Cadastre os tempos de aula da escola antes de continuar.</p> : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {classPeriods.map((period) => (
                    <label key={period.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/40">
                      <Checkbox checked={selectedPeriods.includes(period.id)} onCheckedChange={(checked) => setSelectedPeriods((current) => checked === true ? [...current, period.id] : current.filter((item) => item !== period.id))} />
                      <span>{period.name} <span className="text-muted-foreground">({period.startTime}–{period.endTime})</span></span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>

            <div className="space-y-3 rounded-lg border p-3">
              <div>
                <h3 className="text-sm font-semibold">3. Defina quem dará as aulas</h3>
                <p className="text-xs text-muted-foreground">A mesma disciplina e o mesmo professor serão usados nos dias e horários escolhidos.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="assign-teacher">Professor *</Label>
                <Select
                  value={formTeacher}
                  onValueChange={(v) => {
                    const nextTeacherId = v ?? ''
                    setFormTeacher(nextTeacherId)
                    const nextTeacher = teachers.find((t) => t.id === nextTeacherId)
                    if (nextTeacher) {
                      const stillTeaches = nextTeacher.subjects.some((s) => s.id === formSubject)
                      if (!stillTeaches) {
                        setFormSubject(nextTeacher.subjects.length === 1 ? nextTeacher.subjects[0].id : '')
                      }
                    } else {
                      setFormSubject('')
                    }
                  }}
                  items={teachers.map((t) => {
                    const unavailable = isTeacherUnavailableForSelection(t)
                    return {
                      value: t.id,
                      label: unavailable ? `${t.name} (sem disponibilidade nos dias selecionados)` : t.name,
                    }
                  })}
                >
                  <SelectTrigger id="assign-teacher" className="w-full"><SelectValue placeholder="Selecionar professor" /></SelectTrigger>
                  <SelectContent>
                    {teachers.map((t) => {
                      const unavailable = isTeacherUnavailableForSelection(t)
                      return (
                        <SelectItem key={t.id} value={t.id}>
                          {unavailable ? `${t.name} (sem disponibilidade nos dias selecionados)` : t.name}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
                {assignTarget && unavailableSelectedDays.length > 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Aviso: este professor não marcou disponibilidade para {unavailableSelectedDays.map((day) => WEEK_DAY_LABELS[day]).join(', ')}.
                  </p>
                )}
                {teachers.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum professor cadastrado.{' '}
                    <Link to="/teachers/new" className="font-medium text-primary underline underline-offset-2">
                      Cadastrar professor
                    </Link>
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="assign-subject">Disciplina *</Label>
                <Select
                  value={formSubject}
                  onValueChange={(v) => setFormSubject(v ?? '')}
                  items={availableSubjects.map((s) => ({ value: s.id, label: s.name }))}
                  disabled={!formTeacher || availableSubjects.length === 0}
                >
                  <SelectTrigger id="assign-subject" className="w-full">
                    <SelectValue
                      placeholder={
                        !formTeacher
                          ? 'Selecione um professor primeiro'
                          : availableSubjects.length === 0
                            ? 'Professor sem disciplinas vinculadas'
                            : 'Selecionar disciplina'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSubjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedFormTeacher && availableSubjects.length === 0 && (
                  <p className="text-xs text-destructive">
                    Este professor não possui disciplinas vinculadas.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm" aria-live="polite">
              {selectedDays.length > 0 && selectedPeriods.length > 0
                ? `Serão alocadas ${selectedDays.length * selectedPeriods.length} aulas: ${selectedDays.map((day) => WEEK_DAY_LABELS[day]).join(', ')} × ${selectedPeriods.length} ${selectedPeriods.length === 1 ? 'horário' : 'horários'}.`
                : 'Marque pelo menos um dia e um horário para ver o resumo.'}
            </div>
            {!activeYear && <p role="alert" className="text-sm text-destructive">Defina um ano letivo ativo antes de alocar as aulas.</p>}
          </div>

          {hasAssignConflict && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5">
              <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
              <div>
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                  Conflito de horário
                </p>
                <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">
                  O professor ou a turma já tem aula em: {assignConflicts.map((conflict) => `${WEEK_DAY_LABELS[conflict.day]} — ${conflict.period} (${conflict.classNames.join(', ')})`).join('; ')}. Desmarque esses horários ou escolha outro professor ou horário.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <p className="mr-auto self-center text-[11px] text-muted-foreground">* Campo obrigatório</p>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>Cancelar</Button>
            <Button onClick={handleAssign} disabled={createSlotsBatch.isPending || hasAssignConflict || selectedDays.length === 0 || selectedPeriods.length === 0 || !formTeacher || !formSubject || !activeYear}>
              {createSlotsBatch.isPending ? 'Alocando...' : `Alocar ${selectedDays.length * selectedPeriods.length || ''} aulas`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onConfirm={() => {
          if (!deleteTarget) return
          deleteSlotApiMutation.mutate(deleteTarget, {
            onSettled: () => setDeleteTarget(null),
          })
        }}
        onCancel={() => setDeleteTarget(null)}
        description="Esta aula será removida da grade. Esta ação não pode ser desfeita."
      />
    </div>
  )
}
