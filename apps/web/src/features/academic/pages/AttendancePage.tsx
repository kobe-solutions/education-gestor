import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Calendar, ScanFace, TrendingUp } from 'lucide-react'
import { useClasses } from '../../classes/hooks/useClasses'
import { useClassAttendance, useRegisterBulkAttendance } from '../hooks/useAcademic'
import { useStudents } from '../../students/hooks/useStudents'
import { Button } from '../../../components/ui/button'
import { DateInput } from '../../../components/ui/date-input'
import { Label } from '../../../components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs'
import { Badge } from '../../../components/ui/badge'
import { formatShiftLabel } from '../../../lib/labels'
import { useClassFacialCheckins } from '../../facial/hooks/useFacial'

function formatCheckinTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export function AttendancePage() {
  const today = new Date().toISOString().split('T')[0]
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedClassId = searchParams.get('class') ?? ''
  const date = searchParams.get('date') ?? today
  const [attendance, setAttendance] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState(false)

  const { data: classes } = useClasses()
  const { data: existingAttendances } = useClassAttendance(selectedClassId, date)
  const { data: studentsData } = useStudents()
  const allStudents = studentsData?.data
  const { data: facialCheckins = [] } = useClassFacialCheckins(
    selectedClassId,
    date,
    !!selectedClassId && !!date,
  )
  const facialCheckinsByStudent = useMemo(() => {
    const map = new Map<string, (typeof facialCheckins)[number]>()
    for (const checkin of facialCheckins) {
      if (!map.has(checkin.studentId)) map.set(checkin.studentId, checkin)
    }
    return map
  }, [facialCheckins])
  const bulkMutation = useRegisterBulkAttendance()

  const selectedClass = classes?.find((c) => c.id === selectedClassId)
  const classStudents = selectedClass?.students ?? []
  const studentIds = classStudents.map((s) => s.id)
  const enrolledStudents = allStudents?.filter((s) => studentIds.includes(s.id)) ?? []

  function toggle(studentId: string) {
    setAttendance((prev) => ({ ...prev, [studentId]: !prev[studentId] }))
    setSaved(false)
  }

  function handleSave() {
    const attendances = enrolledStudents.map((s) => ({
      studentId: s.id,
      present: attendance[s.id] ?? true,
    }))
    bulkMutation.mutate(
      { classId: selectedClassId, date, attendances },
      { onSuccess: () => setSaved(true) },
    )
  }

  function initAttendance() {
    if (existingAttendances && existingAttendances.length > 0) {
      const map: Record<string, boolean> = {}
      existingAttendances.forEach((a) => { map[a.studentId] = a.present })
      setAttendance(map)
    } else {
      const map: Record<string, boolean> = {}
      enrolledStudents.forEach((s) => { map[s.id] = true })
      setAttendance(map)
    }
  }

  const isReady = selectedClassId && date && enrolledStudents.length > 0

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Frequência</h1>

      <Tabs defaultValue="registro">
        <TabsList className="w-full! flex-col! md:flex-row! h-auto! md:h-9! bg-background border border-border p-1" aria-label="Abas de frequência">
          <TabsTrigger value="registro" className="!w-full md:!w-auto">
            <Calendar className="size-4 mr-1 shrink-0" />
            Registro de Frequência
          </TabsTrigger>
          <TabsTrigger value="resumo" className="!w-full md:!w-auto">
            <TrendingUp className="size-4 mr-1 shrink-0" />
            Resumo & Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="registro" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-end">
            <div className="space-y-1 min-w-0">
              <Label htmlFor="attendance-class">Turma</Label>
              <Select
                value={selectedClassId}
                onValueChange={(v) => { if (v === null) return; setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!v) next.delete('class'); else next.set('class', v); return next }); setAttendance({}); setSaved(false) }}
                items={classes?.map((c) => ({ value: c.id, label: `${c.name} — ${c.serie?.name ?? formatShiftLabel(c.shift)}` })) ?? []}
              >
                <SelectTrigger id="attendance-class" className="w-full"><SelectValue placeholder="Selecione a turma" /></SelectTrigger>
                <SelectContent>
                  {classes?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} — {c.serie?.name ?? formatShiftLabel(c.shift)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 min-w-0">
              <Label htmlFor="attendance-date">Data</Label>
              <DateInput id="attendance-date" value={date} onValueChange={(value) => { setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!value) next.delete('date'); else next.set('date', value); return next }); setAttendance({}); setSaved(false) }} className="w-full md:w-40 min-w-0" />
            </div>
            {isReady && Object.keys(attendance).length === 0 && (
              <Button variant="outline" onClick={initAttendance} className="w-full md:w-auto shrink-0 mt-1 md:mt-0">Carregar chamada</Button>
            )}
          </div>

          {isReady && Object.keys(attendance).length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm">Chamada — {date}</CardTitle>
                  <div className="flex items-center gap-2">
                    {saved && <span className="text-xs text-green-600">Salvo!</span>}
                    <Button size="sm" onClick={handleSave} disabled={bulkMutation.isPending}>
                      {bulkMutation.isPending ? 'Salvando...' : 'Salvar chamada'}
                    </Button>
                  </div>
                </div>
                {facialCheckins.length > 0 && (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <ScanFace className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {facialCheckins.length} check-in(s) facial(is) nesta data. Cada aluno reconhecido teve a
                    presença marcada automaticamente e a chamada anterior substituída.
                  </p>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aluno</TableHead>
                      <TableHead className="w-48">Check-in facial</TableHead>
                      <TableHead className="w-32 text-center">Presente</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {enrolledStudents.map((s) => {
                      const facialCheckin = facialCheckinsByStudent.get(s.id)
                      const isPresent = attendance[s.id] ?? true
                      return (
                        <TableRow key={s.id}>
                          <TableCell>{s.name}</TableCell>
                          <TableCell>
                            {facialCheckin ? (
                              <div className="flex flex-col items-start gap-1">
                                <Badge variant={facialCheckin.attendanceApplied ? 'success' : 'info'} className="gap-1 text-[10px]">
                                  <ScanFace className="size-3" aria-hidden="true" />
                                  {formatCheckinTime(facialCheckin.occurredAt)}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              type="button"
                              onClick={() => toggle(s.id)}
                              className={`w-8 h-8 rounded-full text-sm font-medium ${
                                isPresent
                                  ? 'bg-green-500/10 text-green-700 dark:text-green-300'
                                  : 'bg-red-500/10 text-red-700 dark:text-red-300'
                              }`}
                            >
                              {isPresent ? 'P' : 'F'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="resumo" className="mt-4">
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              Resumo e histórico de frequência serão exibidos aqui.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
