import { useMemo, useState, useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowRight,
  BookOpen,
  Users,
  GraduationCap,
  TrendingUp,
  Search,
  School,
} from 'lucide-react'
import { useTeacherDashboard, useTeacherDisplayName } from '../hooks/useTeacherDashboard'
import { useClass } from '../../classes/hooks/useClasses'
import { Skeleton } from '../../../components/ui/skeleton'
import { Badge } from '../../../components/ui/badge'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Card, CardContent } from '../../../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../../../components/ui/dialog'
import { TONE_CONFIG, SHIFT_CONFIG } from '../../../lib/colors'
import { cn } from '../../../lib/utils'
import { EmptyState } from '../../../components/EmptyState'
import { formatShiftLabel } from '../../../lib/labels'

function gradeTone(value: number): 'emerald' | 'amber' | 'red' {
  if (value >= 7) return 'emerald'
  if (value >= 5) return 'amber'
  return 'red'
}

function GradeBar({ value }: { value: number }) {
  const tone = gradeTone(value)
  const pct = Math.min(Math.max(value * 10, 3), 100)
  const barColor = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  }[tone]

  return (
    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'hsl(var(--border))' }}>
      <div
        className={cn('h-full rounded-full transition-all duration-500', barColor)}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function MetricCard({
  icon: Icon,
  value,
  label,
  sub,
  tone,
}: {
  icon: React.ElementType
  value: string | number
  label: string
  sub?: string
  tone: keyof typeof TONE_CONFIG
}) {
  const t = TONE_CONFIG[tone]
  return (
    <Card size="sm" className="flex-1 min-w-0">
      <CardContent className="pt-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {label}
            </p>
            <p
              className="mt-1 text-2xl font-extrabold tabular-nums leading-none tracking-tight"
              style={{ color: t.valueColor }}
            >
              {value}
            </p>
            {sub && (
              <p className="text-xs mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {sub}
              </p>
            )}
          </div>
          <div
            className="shrink-0 p-2.5 rounded-xl flex items-center justify-center"
            style={{ background: t.iconBg, color: t.iconColor }}
          >
            <Icon size={20} strokeWidth={2.2} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ShiftBadge({ shift }: { shift: string }) {
  const cfg = SHIFT_CONFIG[shift]
  if (cfg) {
    return (
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${cfg.className}`}
      >
        {cfg.label}
      </span>
    )
  }

  const fallbackClasses: Record<string, string> = {
    matutino: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    vespertino: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    noturno: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    integral: 'bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/30',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${fallbackClasses[shift] ?? 'border-border bg-muted text-muted-foreground'}`}
    >
      {formatShiftLabel(shift)}
    </span>
  )
}

function MyClassesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Skeleton className="h-8 w-8 rounded-md" />
        <div className="flex-1 min-w-0 space-y-2">
          <Skeleton className="h-7 w-56 rounded-md" />
          <Skeleton className="h-4 w-64 rounded-sm" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl p-4 space-y-3"
            style={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
            }}
          >
            <Skeleton className="h-8 w-8 rounded-md" />
            <Skeleton className="h-7 w-14 rounded-sm" />
            <Skeleton className="h-3 w-20 rounded-sm" />
          </div>
        ))}
      </div>
      <Skeleton className="h-9 w-64 rounded-md" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl p-5 space-y-3"
            style={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
            }}
          >
            <div className="flex items-start gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32 rounded-sm" />
                <Skeleton className="h-3 w-20 rounded-sm" />
              </div>
              <Skeleton className="h-5 w-14 rounded-md" />
            </div>
            <Skeleton className="h-4 w-24 rounded-sm" />
            <div className="flex gap-1.5">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MyClassesPage() {
  const teacherName = useTeacherDisplayName()
  const { data, isLoading } = useTeacherDashboard()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchQuery = searchParams.get('q') ?? ''
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [studentsModalClass, setStudentsModalClass] = useState<{ id: string; name: string } | null>(null)
  const { data: selectedClassDetail, isLoading: loadingClassStudents } = useClass(studentsModalClass?.id ?? '')

  // Compute per-class average from performance data
  const classAvgMap = useMemo(() => {
    if (!data) return new Map<string, number>()
    const map = new Map<string, number>()
    for (const p of data.classPerformance) {
      if (p.subjects.length > 0) {
        const avg = p.subjects.reduce((sum, s) => sum + s.averageGrade, 0) / p.subjects.length
        map.set(p.classId, avg)
      }
    }
    return map
  }, [data])

  // Shift breakdown for any DB value
  const shiftBreakdown = useMemo(() => {
    if (!data) return ''
    const counts = new Map<string, number>()
    for (const c of data.classes) {
      counts.set(c.shift, (counts.get(c.shift) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([shift, count]) => `${count} ${formatShiftLabel(shift)}`)
      .join(' · ')
  }, [data])

  // Filter classes by search
  const filteredClasses = useMemo(() => {
    if (!data) return []
    if (!searchQuery.trim()) return data.classes
    const q = searchQuery.trim().toLowerCase()
    return data.classes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subjects.some((s) => s.name.toLowerCase().includes(q)),
    )
  }, [data, searchQuery])

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      e.preventDefault()
      searchInputRef.current?.focus()
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  if (isLoading) return <MyClassesSkeleton />
  if (!data) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
        Não foi possível carregar suas turmas. Tente novamente em instantes.
      </div>
    )
  }

  const totalStudents = data.classes.reduce((sum, c) => sum + c.studentCount, 0)
  const avgPerClass =
    data.classes.length > 0 ? Math.round(totalStudents / data.classes.length) : 0
  const hasSearch = searchQuery.trim().length > 0

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground">
            Minhas Turmas
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {data.classes.length}{' '}
            {data.classes.length === 1 ? 'turma atribuída' : 'turmas atribuídas'} —{' '}
            {teacherName}
          </p>
        </div>
      </div>

      {/* ── Metric Cards ─────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <MetricCard
          icon={GraduationCap}
          value={data.classes.length}
          label="Turmas"
          sub={
            data.classes.length > 0
              ? shiftBreakdown
              : undefined
          }
          tone="indigo"
        />
        <MetricCard
          icon={Users}
          value={totalStudents}
          label="Total de Alunos"
          sub={data.classes.length > 0 ? `Média de ${avgPerClass} por turma` : undefined}
          tone="violet"
        />
        <MetricCard
          icon={TrendingUp}
          value={
            classAvgMap.size > 0
              ? (
                  Array.from(classAvgMap.values()).reduce((a, b) => a + b, 0) /
                  classAvgMap.size
                ).toFixed(1)
              : '—'
          }
          label="Média Geral das Turmas"
          sub={
            classAvgMap.size > 0
              ? `Baseada em ${classAvgMap.size} ${classAvgMap.size === 1 ? 'turma com notas' : 'turmas com notas'}`
              : 'Nenhuma nota registrada'
          }
          tone={classAvgMap.size > 0 ? gradeTone(Array.from(classAvgMap.values()).reduce((a, b) => a + b, 0) / classAvgMap.size) : 'slate'}
        />
      </div>

      {/* ── Search ──────────────────────────────────────── */}
      <div className="relative w-full sm:max-w-xs">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          size={16}
          style={{ color: 'hsl(var(--muted-foreground))' }}
        />
        <Input
          ref={searchInputRef}
          placeholder="Buscar por nome da turma ou disciplina... (pressione /)"
          title="Pressione / para focar a busca"
          value={searchQuery}
          onChange={(e) =>
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev)
              const val = e.target.value
              if (!val) next.delete('q')
              else next.set('q', val)
              return next
            })
          }
          className="pl-9 h-9 text-sm"
        />
      </div>

      {/* ── Class Grid ──────────────────────────────────── */}
      {filteredClasses.length === 0 ? (
        hasSearch ? (
          <EmptyState
            icon={Search}
            title="Nenhuma turma encontrada"
            description={`Nenhum resultado para "${searchQuery}". Tente outro termo.`}
          />
        ) : (
          <EmptyState icon={School} title="Nenhuma turma atribuída" description="Você ainda não foi vinculado a nenhuma turma." />
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {filteredClasses.map((c) => {
            const avgGrade = classAvgMap.get(c.id)
            const avgTone = avgGrade ? gradeTone(avgGrade) : null

            return (
              <Link
                key={c.id}
                to={`/classes/${c.id}`}
                className="group block rounded-xl p-5 transition-all duration-200
                  hover:shadow-md hover:-translate-y-0.5"
                style={{
                  background: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {/* Top: icon + name + shift */}
                <div className="flex items-start gap-3 mb-4">
                  <div
                    className="flex items-center justify-center rounded-lg shrink-0"
                    style={{
                      width: 40,
                      height: 40,
                      background: avgGrade
                        ? TONE_CONFIG[gradeTone(avgGrade)].iconBg
                        : 'rgba(79, 70, 229, 0.12)',
                      color: avgGrade
                        ? TONE_CONFIG[gradeTone(avgGrade)].iconColor
                        : '#818CF8',
                    }}
                  >
                    <BookOpen size={18} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-bold text-sm truncate group-hover:underline"
                      style={{ color: 'hsl(var(--foreground))' }}
                    >
                      {c.name}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {c.subjects.length}{' '}
                      {c.subjects.length === 1 ? 'disciplina' : 'disciplinas'}
                    </p>
                  </div>
                  <ShiftBadge shift={c.shift} />
                </div>

                {/* Student count */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Users
                      size={14}
                      style={{ color: 'hsl(var(--muted-foreground))' }}
                    />
                    <span
                      className="text-sm font-semibold tabular-nums"
                      style={{ color: 'hsl(var(--foreground))' }}
                    >
                      {c.studentCount}
                    </span>
                    <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {c.studentCount === 1 ? 'aluno' : 'alunos'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setStudentsModalClass({ id: c.id, name: c.name })
                    }}
                  >
                    Ver alunos
                  </Button>
                </div>

                {/* Subject badges */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {c.subjects.map((s) => (
                    <Badge key={s.id} variant="secondary" className="text-[10px] font-medium">
                      {s.name}
                    </Badge>
                  ))}
                </div>

                {/* Performance indicator */}
                {avgGrade !== undefined && (
                  <div
                    className="flex items-center gap-3 pt-3"
                    style={{ borderTop: '1px solid hsl(var(--border))' }}
                  >
                    <span className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      Média
                    </span>
                    <span
                      className="text-sm font-extrabold tabular-nums"
                      style={{ color: avgTone ? TONE_CONFIG[avgTone].valueColor : 'hsl(var(--foreground))' }}
                    >
                      {avgGrade.toFixed(1)}
                    </span>
                    <div className="flex-1 max-w-24">
                      <GradeBar value={avgGrade} />
                    </div>
                    <ArrowRight
                      size={13}
                      className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      style={{ color: 'hsl(var(--muted-foreground))' }}
                    />
                  </div>
                )}

                {/* No grades yet */}
                {avgGrade === undefined && (
                  <div
                    className="flex items-center gap-2 pt-3"
                    style={{ borderTop: '1px solid hsl(var(--border))' }}
                  >
                    <span
                      className="text-[11px] italic"
                      style={{ color: 'hsl(var(--muted-foreground))' }}
                    >
                      Sem notas registradas
                    </span>
                    <ArrowRight
                      size={13}
                      className="opacity-0 group-hover:opacity-100 transition-opacity ml-auto shrink-0"
                      style={{ color: 'hsl(var(--muted-foreground))' }}
                    />
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      )}

      {/* ── Modal: Lista de Alunos da Turma ─────────────── */}
      <Dialog open={!!studentsModalClass} onOpenChange={(open) => !open && setStudentsModalClass(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Alunos — {studentsModalClass?.name}</DialogTitle>
          </DialogHeader>
          {loadingClassStudents ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !selectedClassDetail?.students || selectedClassDetail.students.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum aluno matriculado nesta turma.
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y rounded-md border">
              {selectedClassDetail.students.map((student) => (
                <div key={student.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-mono text-muted-foreground w-5">
                      {String(student.studentNumber).padStart(2, '0')}.
                    </span>
                    <span className="font-medium truncate">{student.name}</span>
                  </div>
                  {student.enrollmentCode && (
                    <Badge variant="outline" className="text-[11px] font-mono shrink-0">
                      {student.enrollmentCode}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            {studentsModalClass && (
              <Link
                to={`/classes/${studentsModalClass.id}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Abrir turma completa
              </Link>
            )}
            <Button variant="default" size="sm" onClick={() => setStudentsModalClass(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
