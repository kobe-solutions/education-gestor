import { Link, useParams } from 'react-router'
import { ArrowLeft, BookOpen, FileText, HeartPulse, MapPin, UserRound, Wallet } from 'lucide-react'
import { useGuardianStudentProfile } from '../hooks/useGuardianStudents'
import { PageHead } from '../../../components/PageHead'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { StatusBadge } from '../../../components/StatusBadge'
import { fmtBRL, formatDateBR } from '../../../lib/format'
import { maskCEP, maskCPF, maskPhone, maskRG } from '../../../lib/masks'

function Info({ label, value }: { label: string; value?: string | null }) {
  return <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm font-medium">{value || '—'}</p></div>
}

export function GuardianStudentProfilePage() {
  const { id = '' } = useParams<{ id: string }>()
  const { data: student, isLoading, isError } = useGuardianStudentProfile(id)

  if (isLoading) return <div className="space-y-5"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-48 rounded-xl" /></div>
  if (isError || !student) return <div className="space-y-4"><Link to="/my-student" className={buttonVariants({ variant: 'ghost', className: '-ml-3' })}><ArrowLeft size={16} /> Voltar para meus alunos</Link><div role="alert" className="rounded-xl border p-6 text-sm text-muted-foreground">Não foi possível carregar esta ficha. Confira se o estudante continua vinculado à sua conta.</div></div>

  const address = [student.addressStreet, student.addressNumber, student.addressComplement, student.addressNeighborhood, student.addressCity && student.addressState ? `${student.addressCity}/${student.addressState}` : student.addressCity, student.addressCep ? `CEP ${maskCEP(student.addressCep)}` : null].filter(Boolean).join(', ')

  return (
    <div className="space-y-6">
      <Link to="/my-student" className={buttonVariants({ variant: 'ghost', className: '-ml-3' })}><ArrowLeft size={16} /> Meus alunos</Link>
      <PageHead title={student.name} subtitle={`Ficha do estudante · Matrícula ${student.enrollmentCode}`} />

      <Card><CardContent className="flex flex-wrap items-center gap-4 p-5">
        <div className="size-16 overflow-hidden rounded-full bg-primary/10">
          {student.photoUrl ? <img src={student.photoUrl} alt={student.name} className="size-full object-cover" /> : <div className="flex size-full items-center justify-center text-xl font-semibold text-primary">{student.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>}
        </div>
        <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{student.name}</h2><p className="text-sm text-muted-foreground">{student.internalCode ? `Código ${student.internalCode} · ` : ''}Ingresso {student.enrollmentDate ? formatDateBR(student.enrollmentDate) : 'não informado'}</p></div>
        <StatusBadge status={student.enrollmentStatus} kind="enrollment" />
      </CardContent></Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><UserRound size={17} className="text-primary" />Dados pessoais</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
          <Info label="E-mail" value={student.email} /><Info label="Telefone" value={student.phone ? maskPhone(student.phone) : null} /><Info label="Data de nascimento" value={student.birthDate ? formatDateBR(student.birthDate) : null} /><Info label="Sexo" value={student.sex === 'M' ? 'Masculino' : student.sex === 'F' ? 'Feminino' : student.sex} /><Info label="CPF" value={student.cpf ? maskCPF(student.cpf) : null} /><Info label="RG" value={student.rg ? maskRG(student.rg) : null} /><Info label="Tipo sanguíneo" value={student.bloodType} /><Info label="Naturalidade" value={student.naturalidade} />
          {student.comorbidities && <div className="sm:col-span-2"><Info label="Comorbidades" value={student.comorbidities} /></div>}{student.observations && <div className="sm:col-span-2"><Info label="Observações" value={student.observations} /></div>}
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><MapPin size={17} className="text-primary" />Responsáveis e endereço</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
          {student.guardianAccounts?.map((guardian) => <div key={guardian.id}><Info label="Responsável" value={guardian.name} /><Info label="Telefone" value={guardian.phone ? maskPhone(guardian.phone) : null} /></div>)}<div className="sm:col-span-2"><Info label="Endereço" value={address} /></div>
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><HeartPulse size={17} className="text-primary" />Ficha médica</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
          <Info label="Alergias" value={student.medical?.allergies} /><Info label="Medicamentos" value={student.medical?.medications} /><Info label="Restrições alimentares" value={student.medical?.foodRestrictions} /><Info label="Doenças" value={student.medical?.diseases} /><Info label="Contato médico" value={student.medical?.medicalContact} /><div className="sm:col-span-2"><Info label="Observações adicionais" value={student.medical?.additionalNotes} /></div>
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen size={17} className="text-primary" />Turmas</CardTitle></CardHeader><CardContent className="space-y-2">
          {student.classes.length ? student.classes.map((schoolClass) => <div key={schoolClass.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span className="text-sm font-medium">{schoolClass.name}</span><span className="text-xs text-muted-foreground">{schoolClass.shift}</span></div>) : <p className="text-sm text-muted-foreground">Nenhuma turma vinculada.</p>}
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Wallet size={17} className="text-primary" />Mensalidades</CardTitle></CardHeader><CardContent className="space-y-2">
          {student.tuitions.length ? student.tuitions.map((tuition) => <div key={tuition.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div><p className="text-sm font-medium">Vencimento {formatDateBR(tuition.dueDate)}</p><p className="text-xs text-muted-foreground">{tuition.status === 'paid' ? 'Paga' : tuition.status === 'overdue' ? 'Em atraso' : 'Pendente'}</p></div><span className="text-sm font-semibold">{fmtBRL(Number(tuition.amount))}</span></div>) : <p className="text-sm text-muted-foreground">Nenhuma mensalidade cadastrada.</p>}
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileText size={17} className="text-primary" />Documentos</CardTitle></CardHeader><CardContent className="space-y-2">
          {student.documents.length ? student.documents.map((document) => <a key={document.id} href={document.fileUrl} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm hover:bg-muted/50"><span className="truncate font-medium">{document.name}</span><span className="shrink-0 text-xs text-muted-foreground">{document.type}</span></a>) : <p className="text-sm text-muted-foreground">Nenhum documento cadastrado.</p>}
        </CardContent></Card>
      </div>
    </div>
  )
}
