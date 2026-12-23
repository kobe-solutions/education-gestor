import { useParams, useNavigate, Link } from 'react-router'
import {
  Pencil,
  FileText,
  User,
  CreditCard,
  MapPin,
  HeartPulse,
  BookOpen,
  History,
  ShieldAlert,
  ClipboardList,
  CalendarDays,
} from 'lucide-react'
import { useStudent, useStudentMedical } from '../hooks/useStudents'
import { useStudentTuitions } from '../../financial/hooks/useFinancial'
import { useStudentClasses } from '../../classes/hooks/useClasses'
import { TuitionStatusBadge } from '../../financial/components/TuitionStatusBadge'
import { useFinancialBlocked } from '../../../lib/useFinancialBlocked'
import { fmtBRL, formatDateBR } from '../../../lib/format'
import { maskCEP, maskCPF, maskPhone, maskRG } from '../../../lib/masks'
import { Timeline, type TimelineEntry } from '../../../components/Timeline'
import { ENROLLMENT_STATUS_LABELS } from '../../../lib/labels'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { StatusBadge } from '../../../components/StatusBadge'
import { Breadcrumbs } from '../../../components/Breadcrumbs'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { useAuth } from '../../../contexts/AuthContext'
import { useStudentOccurrences, useStudentWarnings } from '../../student-discipline/hooks/useStudentDiscipline'

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: student, isLoading } = useStudent(id!)
  const { payload } = useAuth()
  const canViewDiscipline = payload?.role === 'gestor' || payload?.role === 'professor'
  const { data: warnings = [], isLoading: warningsLoading } = useStudentWarnings(id!, canViewDiscipline)
  const { data: occurrences = [], isLoading: occurrencesLoading } = useStudentOccurrences(id!, canViewDiscipline)
  const { data: tuitions } = useStudentTuitions(id!)
  const { blocked: financialBlocked } = useFinancialBlocked()
  const { data: medical } = useStudentMedical(id!)
  const { data: studentClasses = [] } = useStudentClasses(id!)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-sm text-muted-foreground">Carregando aluno...</p>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-sm text-destructive font-medium">Aluno não encontrado</p>
        <Button size="sm" variant="outline" onClick={() => navigate('/students')}>
          Voltar para lista
        </Button>
      </div>
    )
  }

  const historyEntries: TimelineEntry[] = [
    {
      id: 'created:1',
      date: student.createdAt,
      title: 'Aluno cadastrado',
      description: `Matrícula ${student.enrollmentCode}${student.internalCode ? ` · Cód. ${student.internalCode}` : ''}`,
      icon: User,
      tone: 'primary',
    },
    ...(student.enrollmentDate
      ? [{
          id: 'enrolled:1',
          date: student.enrollmentDate,
          title: 'Ingresso registrado',
          description: `Situação: ${ENROLLMENT_STATUS_LABELS[student.enrollmentStatus]}`,
          icon: BookOpen,
          tone: 'success',
        } as TimelineEntry]
      : []),
    ...(studentClasses.length > 0
      ? [{
          id: 'classes:1',
          date: student.updatedAt,
          title: 'Turmas vinculadas',
          description: studentClasses.map((c) => c.name).join(', '),
          icon: BookOpen,
          tone: 'muted',
        } as TimelineEntry]
      : []),
    ...(tuitions ?? []).map<TimelineEntry>((t, idx) => ({
      id: `tuition:${idx}`,
      date: t.paidAt ?? t.createdAt,
      title: t.paidAt ? 'Mensalidade paga' : 'Mensalidade registrada',
      description: `${formatDateBR(t.dueDate)} · ${fmtBRL(t.amount)} · ${t.paidAt ? 'Paga' : t.status === 'overdue' ? 'Em atraso' : 'Pendente'}`,
      icon: CreditCard,
      tone: t.paidAt ? 'success' : t.status === 'overdue' ? 'warning' : 'muted',
    })),
  ]

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Pessoas', to: '/people' },
          { label: 'Alunos', to: '/students' },
          { label: student.name },
        ]}
      />

      {/* Header Profile Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-16 w-16 rounded-full border-2 border-primary/20 bg-primary/10 text-primary flex items-center justify-center font-bold text-xl shrink-0 overflow-hidden">
                {student.photoUrl ? (
                  <img
                    src={student.photoUrl}
                    alt={student.name}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(student.name)
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground truncate">
                  {student.name}
                </h1>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="mono text-xs text-muted-foreground">
                    Matrícula: {student.enrollmentCode}
                  </span>
                  {student.internalCode && (
                    <span className="text-xs text-muted-foreground">
                      · Cód. {student.internalCode}
                    </span>
                  )}
                  <StatusBadge status={student.enrollmentStatus} kind="enrollment" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              <Link to={`/students/${id}/report`}>
                <Button size="sm" variant="outline">
                  <FileText className="h-4 w-4 mr-1.5" />
                  Boletim
                </Button>
              </Link>
              <Link to={`/students/${id}/edit`}>
                <Button size="sm">
                  <Pencil className="h-4 w-4 mr-1.5" />
                  Editar aluno
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grid de Informações */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Coluna Principal (2 terços no desktop) */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Dados Pessoais */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Dados pessoais
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="text-sm font-medium mt-0.5 truncate">{student.email || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Telefone</p>
                  <p className="text-sm font-medium mt-0.5">{student.phone ? maskPhone(student.phone) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Nascimento</p>
                  <p className="text-sm font-medium mt-0.5">
                    {student.birthDate ? formatDateBR(student.birthDate) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Sexo</p>
                  <p className="text-sm font-medium mt-0.5">
                    {student.sex === 'M' ? 'Masculino' : student.sex === 'F' ? 'Feminino' : student.sex || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">CPF</p>
                  <p className="text-sm font-medium mt-0.5">{student.cpf ? maskCPF(student.cpf) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">RG</p>
                  <p className="text-sm font-medium mt-0.5">{student.rg ? maskRG(student.rg) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tipo sanguíneo</p>
                  <p className="text-sm font-medium mt-0.5">{student.bloodType || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Naturalidade</p>
                  <p className="text-sm font-medium mt-0.5">{student.naturalidade || '—'}</p>
                </div>
              </div>

              {(student.comorbidities || student.observations) && (
                <div className="pt-4 border-t space-y-3">
                  {student.comorbidities && (
                    <div>
                      <p className="text-xs text-muted-foreground">Comorbidades</p>
                      <p className="text-sm mt-0.5">{student.comorbidities}</p>
                    </div>
                  )}
                  {student.observations && (
                    <div>
                      <p className="text-xs text-muted-foreground">Observações</p>
                      <p className="text-sm mt-0.5 whitespace-pre-wrap">{student.observations}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Família & Endereço */}
          {(student.motherName || student.fatherName || student.addressStreet || student.addressCity) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Família & Endereço
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(student.motherName || student.fatherName || student.motherPhone) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {student.motherName && (
                      <div>
                        <p className="text-xs text-muted-foreground">Nome da mãe</p>
                        <p className="text-sm font-medium mt-0.5">{student.motherName}</p>
                      </div>
                    )}
                    {student.motherPhone && (
                      <div>
                        <p className="text-xs text-muted-foreground">Telefone da mãe</p>
                        <p className="text-sm font-medium mt-0.5">{maskPhone(student.motherPhone)}</p>
                      </div>
                    )}
                    {student.fatherName && (
                      <div>
                        <p className="text-xs text-muted-foreground">Nome do pai</p>
                        <p className="text-sm font-medium mt-0.5">{student.fatherName}</p>
                      </div>
                    )}
                  </div>
                )}

                {(student.addressStreet || student.addressCity) && (
                  <div className="pt-3 border-t">
                    <p className="text-xs text-muted-foreground">Endereço residencial</p>
                    <p className="text-sm font-medium mt-0.5">
                      {[
                        student.addressStreet,
                        student.addressNumber,
                        student.addressComplement,
                        student.addressNeighborhood,
                        student.addressCity && student.addressState
                          ? `${student.addressCity}/${student.addressState}`
                          : student.addressCity,
                        student.addressCep ? `CEP: ${maskCEP(student.addressCep)}` : undefined,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

        </div>

        {/* Coluna Lateral (1 terço no desktop) */}
        <div className="min-w-0 space-y-6">
          {/* Turmas Matriculadas */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Turmas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {studentClasses.length === 0 ? (
                <p className="text-xs text-center py-4 text-muted-foreground">
                  Sem turmas vinculadas
                </p>
              ) : (
                <div className="space-y-2">
                  {studentClasses.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 border rounded-md p-2.5">
                      <span className="text-sm font-medium">{c.name}</span>
                      <Link to={`/classes/${c.id}`}>
                        <Button size="sm" variant="ghost" className="text-xs h-7 px-2">
                          Ver turma
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {canViewDiscipline && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-primary" />
                  Advertências e ocorrências
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <section className="space-y-2" aria-label="Advertências do aluno">
                  <h3 className="text-sm font-semibold">Advertências</h3>
                  {warningsLoading ? (
                    <p className="py-2 text-xs text-muted-foreground">Carregando advertências…</p>
                  ) : warnings.length === 0 ? (
                    <p className="py-2 text-xs text-muted-foreground">Nenhuma advertência registrada.</p>
                  ) : warnings.map((warning) => (
                    <article key={warning.id} className="rounded-md border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">{warning.title}</p>
                        <Badge variant="warning" className="shrink-0">
                          {warning.severity === 'leve' ? 'Grau 1 · Leve' : warning.severity === 'suspensao' ? 'Grau 2 · Suspensão' : 'Grau 3 · Expulsão'}
                        </Badge>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{warning.description}</p>
                      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />{formatDateBR(warning.issuedAt)}
                      </p>
                    </article>
                  ))}
                </section>

                <section className="space-y-2 border-t pt-4" aria-label="Ocorrências do aluno">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <ClipboardList className="h-3.5 w-3.5 text-primary" />Ocorrências
                  </h3>
                  {occurrencesLoading ? (
                    <p className="py-2 text-xs text-muted-foreground">Carregando ocorrências…</p>
                  ) : occurrences.length === 0 ? (
                    <p className="py-2 text-xs text-muted-foreground">Nenhuma ocorrência registrada.</p>
                  ) : occurrences.map((occurrence) => (
                    <article key={occurrence.id} className="rounded-md border p-3">
                      <p className="text-sm font-medium">{occurrence.title}</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{occurrence.description}</p>
                      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />{formatDateBR(occurrence.issuedAt)}
                      </p>
                    </article>
                  ))}
                </section>
              </CardContent>
            </Card>
          )}

          {/* Ficha Médica */}
          {medical &&
            (medical.allergies ||
              medical.medications ||
              medical.foodRestrictions ||
              medical.diseases ||
              medical.medicalContact) && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <HeartPulse className="h-4 w-4 text-primary" />
                    Ficha Médica
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {medical.allergies && (
                    <div>
                      <p className="text-xs text-muted-foreground">Alergias</p>
                      <p className="font-medium mt-0.5">{medical.allergies}</p>
                    </div>
                  )}
                  {medical.medications && (
                    <div>
                      <p className="text-xs text-muted-foreground">Medicamentos em uso</p>
                      <p className="font-medium mt-0.5">{medical.medications}</p>
                    </div>
                  )}
                  {medical.foodRestrictions && (
                    <div>
                      <p className="text-xs text-muted-foreground">Restrições alimentares</p>
                      <p className="font-medium mt-0.5">{medical.foodRestrictions}</p>
                    </div>
                  )}
                  {medical.diseases && (
                    <div>
                      <p className="text-xs text-muted-foreground">Doenças crônicas</p>
                      <p className="font-medium mt-0.5">{medical.diseases}</p>
                    </div>
                  )}
                  {medical.medicalContact && (
                    <div>
                      <p className="text-xs text-muted-foreground">Contato médico</p>
                      <p className="font-medium mt-0.5">{medical.medicalContact}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

          {/* Histórico */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                Histórico
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline entries={historyEntries} />
            </CardContent>
          </Card>

          {!financialBlocked && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                Mensalidades
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!tuitions || tuitions.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <p className="text-xs font-medium text-muted-foreground">
                    Nenhuma mensalidade registrada para este aluno
                  </p>
                  <p className="text-[11px] text-muted-foreground max-w-xs">
                    Gere cobranças individuais ou em lote na área financeira para acompanhar vencimentos e pagamentos aqui.
                  </p>
                  <Link
                    to="/financial"
                    className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-1' })}
                  >
                    Ir para Mensalidades
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[360px] text-sm" aria-label="Mensalidades do aluno">
                    <thead>
                      <tr className="border-b text-[11px] text-muted-foreground font-semibold uppercase tracking-wider">
                        <th className="text-left py-2 px-2">Vencimento</th>
                        <th className="text-left py-2 px-2">Valor</th>
                        <th className="text-left py-2 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {tuitions.map((t) => (
                        <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2 px-2 text-xs">{formatDateBR(t.dueDate)}</td>
                          <td className="py-2 px-2 text-xs tabular-nums font-medium">{fmtBRL(t.amount)}</td>
                          <td className="py-2 px-2">
                            <TuitionStatusBadge status={t.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </div>
      </div>

    </div>
  )
}

