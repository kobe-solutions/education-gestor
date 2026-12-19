import { useMemo, useState } from 'react'
import { AlertCircle, CalendarDays, ClipboardList, ShieldAlert, UserRound } from 'lucide-react'
import type { StudentOccurrence, StudentWarning, WarningSeverity } from '@education-gestor/types'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Textarea } from '../../../components/ui/textarea'
import {
  useCreateStudentOccurrence,
  useCreateStudentWarning,
  useDisciplineStudents,
  useStudentOccurrences,
  useStudentWarnings,
} from '../hooks/useStudentDiscipline'

type RecordKind = 'warning' | 'occurrence'

const severityLabels: Record<WarningSeverity, string> = {
  leve: 'Grau 1 · Leve',
  suspensao: 'Grau 2 · Suspensão',
  expulsao: 'Grau 3 · Expulsão',
}

function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function formatIssuedDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function normalizeName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
}

function RecordHistory({ kind, warnings, occurrences, isLoading }: {
  kind: RecordKind
  warnings: StudentWarning[]
  occurrences: StudentOccurrence[]
  isLoading: boolean
}) {
  const isWarning = kind === 'warning'
  const records = isWarning ? warnings : occurrences

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isWarning ? <ShieldAlert className="size-4 text-primary" /> : <ClipboardList className="size-4 text-primary" />}
          Histórico de {isWarning ? 'advertências' : 'ocorrências'}
        </CardTitle>
        <CardDescription>Registros já associados ao aluno selecionado.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando histórico…</p>
        ) : records.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum registro encontrado.
          </div>
        ) : (
          records.map((record) => (
            <article key={record.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-semibold">{record.title}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {isWarning && <Badge variant="warning">{severityLabels[(record as StudentWarning).severity]}</Badge>}
                  <Badge variant="outline" className="gap-1">
                    <CalendarDays className="size-3" />{formatIssuedDate(record.issuedAt)}
                  </Badge>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{record.description}</p>
            </article>
          ))
        )}
      </CardContent>
    </Card>
  )
}

export function StudentDisciplinePage() {
  const [studentSearch, setStudentSearch] = useState('')
  const [studentId, setStudentId] = useState('')
  const [showStudentOptions, setShowStudentOptions] = useState(false)
  const [kind, setKind] = useState<RecordKind>('warning')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [issuedDate, setIssuedDate] = useState(today)
  const [severity, setSeverity] = useState<WarningSeverity>('leve')
  const { data: students = [], isLoading: studentsLoading } = useDisciplineStudents(studentSearch)
  const selectedStudent = useMemo(
    () => students.find((student) => student.id === studentId),
    [students, studentId],
  )
  const matchingStudents = useMemo(() => {
    const prefix = normalizeName(studentSearch.trim())
    if (!prefix) return []
    return students.filter((student) => normalizeName(student.name).startsWith(prefix))
  }, [students, studentSearch])
  const { data: warnings = [], isLoading: warningsLoading } = useStudentWarnings(studentId)
  const { data: occurrences = [], isLoading: occurrencesLoading } = useStudentOccurrences(studentId)
  const clearForm = () => {
    setTitle('')
    setDescription('')
    setIssuedDate(today())
  }
  const warningMutation = useCreateStudentWarning(studentId, clearForm)
  const occurrenceMutation = useCreateStudentOccurrence(studentId, clearForm)
  const isSubmitting = warningMutation.isPending || occurrenceMutation.isPending

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!studentId) return
    const input = { title: title.trim(), description: description.trim(), issuedAt: `${issuedDate}T12:00:00.000Z` }
    if (kind === 'warning') warningMutation.mutate({ ...input, severity })
    else occurrenceMutation.mutate(input)
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="Advertências e ocorrências"
        subtitle="Consulte o histórico e registre situações relacionadas aos alunos."
        backTo="/academic"
      />

      <Card className="overflow-visible">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserRound className="size-4 text-primary" />Selecionar aluno</CardTitle>
          <CardDescription>Digite o nome do aluno e selecione uma opção para acessar o histórico individual.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-xl space-y-2">
            <Label htmlFor="student-search">Nome do aluno</Label>
            <div className="relative">
              <Input
                id="student-search"
                value={studentSearch}
                onFocus={() => setShowStudentOptions(true)}
                onBlur={() => setShowStudentOptions(false)}
                onChange={(event) => {
                  setStudentSearch(event.target.value)
                  setStudentId('')
                  setShowStudentOptions(true)
                }}
                placeholder="Comece a digitar o nome"
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={showStudentOptions && !!studentSearch.trim()}
                aria-controls="student-search-options"
              />
              {showStudentOptions && !!studentSearch.trim() && (
                <div id="student-search-options" role="listbox" className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg">
                  {studentsLoading ? (
                    <p className="px-3 py-2 text-sm text-muted-foreground">Buscando alunos…</p>
                  ) : matchingStudents.length ? (
                    matchingStudents.map((student) => (
                      <button
                        key={student.id}
                        type="button"
                        role="option"
                        aria-selected={student.id === studentId}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setStudentId(student.id)
                          setStudentSearch(student.name)
                          setShowStudentOptions(false)
                        }}
                        className="w-full rounded-sm px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
                      >
                        {student.name}
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum nome encontrado com esse início.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {!studentId ? (
        <div className="flex items-start gap-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />Selecione um aluno para consultar ou adicionar registros.
        </div>
      ) : (
        <>
          {selectedStudent && (
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm">
              <span className="font-semibold">{selectedStudent.name}</span>
            </div>
          )}

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Adicionar registro</CardTitle>
                <CardDescription>Escolha o tipo e preencha os dados da situação.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1" role="group" aria-label="Tipo de registro">
                  <Button type="button" variant={kind === 'warning' ? 'default' : 'ghost'} onClick={() => setKind('warning')}>
                    Advertência
                  </Button>
                  <Button type="button" variant={kind === 'occurrence' ? 'default' : 'ghost'} onClick={() => setKind('occurrence')}>
                    Ocorrência
                  </Button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="record-title">Título</Label>
                    <Input id="record-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="record-description">Descrição</Label>
                    <Textarea id="record-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} rows={4} required />
                  </div>
                  {kind === 'warning' && (
                    <div className="space-y-2">
                      <Label htmlFor="warning-severity">Severidade</Label>
                      <Select value={severity} onValueChange={(value) => value && setSeverity(value as WarningSeverity)}>
                        <SelectTrigger id="warning-severity" className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(Object.entries(severityLabels) as [WarningSeverity, string][]).map(([value, label]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="issued-date">Data de expedição</Label>
                    <Input id="issued-date" type="date" value={issuedDate} onChange={(event) => setIssuedDate(event.target.value)} required />
                  </div>
                  <Button type="submit" disabled={isSubmitting || !title.trim() || !description.trim()}>
                    {isSubmitting ? 'Salvando…' : `Registrar ${kind === 'warning' ? 'advertência' : 'ocorrência'}`}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <RecordHistory
              kind={kind}
              warnings={warnings}
              occurrences={occurrences}
              isLoading={kind === 'warning' ? warningsLoading : occurrencesLoading}
            />
          </div>
        </>
      )}
    </div>
  )
}
