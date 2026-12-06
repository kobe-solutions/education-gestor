import { useRef, useState } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Upload, FileText, Trash2, Camera, CheckCircle2 } from 'lucide-react'
import { toast } from '../../../lib/toast'
import { maskCEP, maskCPF, maskPhone, maskRG } from '../../../lib/masks'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { useDraftForm } from '../../../lib/useDraftForm'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../components/ui/tabs'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { PasswordInput } from '../../../components/ui/password-input'
import { MaskedInput } from '../../../components/ui/masked-input'
import { Label } from '../../../components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Badge } from '../../../components/ui/badge'
import {
  useTeacher,
  useCreateTeacher,
  useUpdateTeacher,
  useChangeTeacherPassword,
  useUploadTeacherPhoto,
  useTeacherDocuments,
  useUploadTeacherDocument,
  useDeleteTeacherDocument,
  useAddTeacherSubject,
  useRemoveTeacherSubject,
} from '../hooks/useTeachers'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { Avatar } from '../../../components/Avatar'
import { useAuth } from '../../../contexts/AuthContext'
import { useSecretariaSchools } from '../../secretarias/hooks/useSecretarias'
import { DOCUMENT_TYPE_LABELS } from '../../../lib/labels'

function Opt() {
  return <span className="ml-1 text-[10px] font-normal text-muted-foreground">(opcional)</span>
}

const teacherStepClass = '!h-auto !min-h-11 !w-full whitespace-normal rounded-lg border border-border !bg-background px-2 text-left text-xs data-active:!border-primary data-active:!bg-secondary sm:text-sm'

// ─── Schemas ──────────────────────────────────────────────────────────────────

const pessoalSchema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres').optional().or(z.literal('')),
  cpf: z.string().optional(),
  rg: z.string().optional(),
  birthDate: z.string().optional(),
  sex: z.enum(['M', 'F', 'outro']).optional(),
  nationality: z.string().optional(),
  maritalStatus: z.string().optional(),
  phone: z.string().optional(),
})

const enderecoSchema = z.object({
  addressCep: z.string().optional(),
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressComplement: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
})

const profissionalSchema = z.object({
  position: z.string().optional(),
  contractType: z.enum(['clt', 'temporario', 'horista', 'efetivo']).optional(),
  workload: z.string().optional(),
  workShift: z.enum(['matutino', 'vespertino', 'noturno', 'integral']).optional(),
  employmentStatus: z.enum(['ativo', 'inativo', 'licenca']).optional(),
  availableDays: z.array(z.string()).optional(),
  availableShifts: z.array(z.string()).optional(),
})

const AVAILABLE_DAY_OPTIONS = [
  { value: 'monday', label: 'Segunda' },
  { value: 'tuesday', label: 'Terça' },
  { value: 'wednesday', label: 'Quarta' },
  { value: 'thursday', label: 'Quinta' },
  { value: 'friday', label: 'Sexta' },
  { value: 'saturday', label: 'Sábado' },
] as const

const formacaoSchema = z.object({
  educationLevel: z.string().optional(),
  degree: z.string().optional(),
  institution: z.string().optional(),
  professionalRegistry: z.string().optional(),
})

const financeiroSchema = z.object({
  bank: z.string().optional(),
  agency: z.string().optional(),
  accountNumber: z.string().optional(),
  accountType: z.string().optional(),
  pixKey: z.string().optional(),
})

const senhaSchema = z.object({
  password: z.string().min(8, 'Mínimo 8 caracteres'),
})

type PessoalForm = z.infer<typeof pessoalSchema>
type EnderecoForm = z.infer<typeof enderecoSchema>
type ProfissionalForm = z.infer<typeof profissionalSchema>
type FormacaoForm = z.infer<typeof formacaoSchema>
type FinanceiroForm = z.infer<typeof financeiroSchema>
type SenhaForm = z.infer<typeof senhaSchema>

import { EMPLOYMENT_STATUS_LABELS, CONTRACT_LABELS, WORK_SHIFT_LABELS } from '../../../lib/labels'

// ─── Componente ───────────────────────────────────────────────────────────────

export function TeacherFormPage() {
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const isEdit = !!id
  const justCreated = Boolean((location.state as { justCreated?: boolean } | null)?.justCreated)

  const { data: teacher, isLoading } = useTeacher(id ?? '')
  const createTeacher = useCreateTeacher()
  const updateTeacher = useUpdateTeacher(id ?? '')
  const changePassword = useChangeTeacherPassword(id ?? '')

  // ── Forms ──────────────────────────────────────────────────────────────────

  const pessoalForm = useForm<PessoalForm>({
    resolver: zodResolver(pessoalSchema),
    mode: 'onBlur',
    values: teacher ? {
      name: teacher.name,
      email: teacher.email,
      password: '',
      cpf: teacher.cpf ? maskCPF(teacher.cpf) : '',
      rg: teacher.rg ? maskRG(teacher.rg) : '',
      birthDate: teacher.birthDate ?? '',
      sex: (teacher.sex as 'M' | 'F' | 'outro') ?? undefined,
      nationality: teacher.nationality ?? '',
      maritalStatus: teacher.maritalStatus ?? '',
      phone: teacher.phone ? maskPhone(teacher.phone) : '',
    } : undefined,
  })

  useUnsavedChanges(pessoalForm.formState.isDirty)

  const enderecoForm = useForm<EnderecoForm>({
    resolver: zodResolver(enderecoSchema),
    mode: 'onBlur',
    values: teacher ? {
      addressCep: teacher.addressCep ? maskCEP(teacher.addressCep) : '',
      addressStreet: teacher.addressStreet ?? '',
      addressNumber: teacher.addressNumber ?? '',
      addressComplement: teacher.addressComplement ?? '',
      addressNeighborhood: teacher.addressNeighborhood ?? '',
      addressCity: teacher.addressCity ?? '',
      addressState: teacher.addressState ?? '',
    } : undefined,
  })

  const profissionalForm = useForm<ProfissionalForm>({
    resolver: zodResolver(profissionalSchema),
    mode: 'onBlur',
    values: teacher ? {
      position: teacher.position ?? '',
      contractType: (teacher.contractType as any) ?? undefined,
      workload: teacher.workload ?? '',
      workShift: (teacher.workShift as any) ?? undefined,
      employmentStatus: teacher.employmentStatus ?? 'ativo',
      availableDays: teacher.availableDays ?? [],
      availableShifts: teacher.availableShifts ?? [],
    } : undefined,
  })

  const formacaoForm = useForm<FormacaoForm>({
    resolver: zodResolver(formacaoSchema),
    mode: 'onBlur',
    values: teacher ? {
      educationLevel: teacher.educationLevel ?? '',
      degree: teacher.degree ?? '',
      institution: teacher.institution ?? '',
      professionalRegistry: teacher.professionalRegistry ?? '',
    } : undefined,
  })

  const financeiroForm = useForm<FinanceiroForm>({
    resolver: zodResolver(financeiroSchema),
    mode: 'onBlur',
    values: teacher ? {
      bank: teacher.bank ?? '',
      agency: teacher.agency ?? '',
      accountNumber: teacher.accountNumber ?? '',
      accountType: teacher.accountType ?? '',
      pixKey: teacher.pixKey ?? '',
    } : undefined,
  })

  const senhaForm = useForm<SenhaForm>({ resolver: zodResolver(senhaSchema), mode: 'onBlur' })
  const teacherDraftId = id ?? 'new'
  const pessoalDraft = useDraftForm(pessoalForm, `teacher:${teacherDraftId}:personal`, true, ['password'])
  const enderecoDraft = useDraftForm(enderecoForm, `teacher:${teacherDraftId}:address`)
  const profissionalDraft = useDraftForm(profissionalForm, `teacher:${teacherDraftId}:professional`)
  const formacaoDraft = useDraftForm(formacaoForm, `teacher:${teacherDraftId}:education`)
  const financeiroDraft = useDraftForm(financeiroForm, `teacher:${teacherDraftId}:financial`)

  // ── Photo & Documents ──────────────────────────────────────────────────
  const photoInputRef = useRef<HTMLInputElement>(null)
  const uploadPhoto = useUploadTeacherPhoto(id ?? '')
  const { data: documents = [] } = useTeacherDocuments(id ?? '')
  const uploadDocument = useUploadTeacherDocument(id ?? '')
  const deleteDocument = useDeleteTeacherDocument(id ?? '')
  const docInputRef = useRef<HTMLInputElement>(null)
  const [docType, setDocType] = useState('outros')
  const [photoUploadProgress, setPhotoUploadProgress] = useState(0)
  const [docUploadProgress, setDocUploadProgress] = useState(0)

  // ── Disciplinas ────────────────────────────────────────────────────────
  const { data: subjects = [] } = useSubjects()
  const addSubject = useAddTeacherSubject(id ?? '')
  const removeSubject = useRemoveTeacherSubject(id ?? '')
  const [subjectToAdd, setSubjectToAdd] = useState('')

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoUploadProgress(0)
    uploadPhoto.mutate({ file, onProgress: setPhotoUploadProgress }, {
      onSuccess: () => toast.success('Foto atualizada'),
      onError: () => toast.error('Erro ao enviar foto'),
      onSettled: () => setPhotoUploadProgress(0),
    })
  }

  function handleDocUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setDocUploadProgress(0)
    uploadDocument.mutate({ file, type: docType, onProgress: setDocUploadProgress }, {
      onSuccess: () => toast.success('Documento anexado'),
      onError: () => toast.error('Erro ao enviar documento'),
      onSettled: () => setDocUploadProgress(0),
    })
    e.target.value = ''
  }

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function onSavePessoal(data: PessoalForm) {
    const { password, ...rest } = data
    const cleaned = {
      ...rest,
      cpf: rest.cpf || undefined,
      rg: rest.rg || undefined,
      birthDate: rest.birthDate || undefined,
      nationality: rest.nationality || undefined,
      maritalStatus: rest.maritalStatus || undefined,
      phone: rest.phone || undefined,
    }
    if (isEdit) {
      await updateTeacher.mutateAsync(cleaned)
      if (password) {
        await changePassword.mutateAsync(password)
        toast.success('Dados e senha atualizados')
      } else {
        toast.success('Dados pessoais salvos')
      }
      pessoalDraft.clear()
    } else {
      if (!password) {
        pessoalForm.setError('password', { message: 'Senha obrigatória' })
        return
      }
      const created = await createTeacher.mutateAsync({ ...cleaned, password })
      pessoalDraft.clear()
      toast.success('Professor cadastrado!')
      navigate(`/teachers/${created.id}/edit`, { replace: true, state: { justCreated: true } })
    }
  }

  async function onSaveEndereco(data: EnderecoForm) {
    await updateTeacher.mutateAsync(data)
    enderecoDraft.clear()
    toast.success('Endereço salvo')
  }

  async function onSaveProfissional(data: ProfissionalForm) {
    await updateTeacher.mutateAsync(data)
    profissionalDraft.clear()
    toast.success('Dados profissionais salvos')
  }

  async function onSaveFormacao(data: FormacaoForm) {
    await updateTeacher.mutateAsync(data)
    formacaoDraft.clear()
    toast.success('Formação acadêmica salva')
  }

  async function onSaveFinanceiro(data: FinanceiroForm) {
    await updateTeacher.mutateAsync(data)
    financeiroDraft.clear()
    toast.success('Dados financeiros salvos')
  }

  async function onChangeSenha(data: SenhaForm) {
    await changePassword.mutateAsync(data.password)
    toast.success('Senha alterada')
    senhaForm.reset()
  }

  // ── Guard: secretaria sem escolas não pode criar ──────────────────────────

  const { payload } = useAuth()
  const isSecretaria = payload?.role === 'secretaria'
  const secretariaId = isSecretaria ? (payload as Record<string, unknown>).secretariaId as string : undefined
  const { data: linkedSchools, isLoading: loadingSchools } = useSecretariaSchools(secretariaId ?? '')
  const showBlocked = !isEdit && isSecretaria && !loadingSchools && linkedSchools?.length === 0

  if (isLoading && isEdit) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>
  }

  if (showBlocked) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center space-y-4">
        <div className="text-5xl">🏫</div>
        <h2 className="text-xl font-semibold">Nenhuma escola vinculada</h2>
        <p className="text-muted-foreground">
          Esta Secretaria de Educação ainda não tem escolas vinculadas. Peça a um administrador
          da plataforma para incluir escolas na rede antes de cadastrar professores.
        </p>
        <Button variant="outline" onClick={() => navigate('/teachers')}>
          Voltar para professores
        </Button>
      </div>
    )
  }

  if (loadingSchools && !isEdit && isSecretaria) {
    return <p className="text-sm text-muted-foreground">Verificando permissões...</p>
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold">
            {isEdit ? teacher?.name : 'Novo Professor'}
          </h1>
          {isEdit && teacher && (
            <p className="text-xs text-muted-foreground flex items-center gap-2">
              {teacher.position && <span>{teacher.position}</span>}
              <Badge
                variant={teacher.employmentStatus === 'ativo' ? 'success' : 'secondary'}
                className="text-[10px] h-4 px-1.5"
              >
                {EMPLOYMENT_STATUS_LABELS[teacher.employmentStatus]}
              </Badge>
            </p>
          )}
        </div>
      </div>

      {!isEdit && <p className="rounded-lg border border-primary/20 bg-secondary px-4 py-3 text-sm text-secondary-foreground">Comece pelos dados pessoais. Depois de salvar o cadastro, as outras etapas ficarão disponíveis.</p>}
      {isEdit && justCreated && (
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-medium">Cadastro inicial salvo! As etapas 2 a 7 foram liberadas.</p>
            <p className="text-xs opacity-90">Você já pode preencher endereço, dados de trabalho, formação, disciplinas, documentos e dados bancários.</p>
          </div>
        </div>
      )}
      <Tabs defaultValue="pessoal" className="space-y-4">
        <div>
          {isEdit && <p className="mb-2 text-sm text-muted-foreground">As informações são separadas por assunto. Salve uma etapa antes de seguir para outra.</p>}
          <TabsList className="!grid !h-auto !w-full grid-cols-2 gap-2 rounded-xl bg-transparent p-0 sm:grid-cols-3 lg:grid-cols-4">
            <TabsTrigger className={teacherStepClass} value="pessoal">1. Dados pessoais</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="endereco" disabled={!isEdit}>2. Endereço</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="profissional" disabled={!isEdit}>3. Trabalho</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="formacao" disabled={!isEdit}>4. Formação</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="disciplinas" disabled={!isEdit}>5. Disciplinas</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="documentos" disabled={!isEdit}>6. Documentos</TabsTrigger>
            <TabsTrigger className={teacherStepClass} value="financeiro" disabled={!isEdit}>7. Banco e senha</TabsTrigger>
          </TabsList>
        </div>

        {/* ── Aba 1: Dados Pessoais ──────────────────────────────────────── */}
        <TabsContent value="pessoal">
          <form onSubmit={pessoalForm.handleSubmit(onSavePessoal)} className="space-y-4">
            {isEdit && (
              <Card className="md:col-span-1 p-5 flex flex-col items-center justify-start gap-4 h-fit">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-center w-full">
                  Foto
                </div>
                <div className="relative group">
                  <Avatar name={teacher?.name ?? ''} photoUrl={teacher?.photoUrl} size={96} className="rounded-full" />
                  <button
                    type="button"
                    aria-label="Alterar foto do professor"
                    className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={uploadPhoto.isPending}
                  >
                    <Camera className="h-6 w-6 text-white" aria-hidden="true" />
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                </div>
                <p className="text-xs text-muted-foreground">JPEG, PNG ou WebP. Máximo 10MB.</p>
                {uploadPhoto.isPending && (
                  <div className="w-full space-y-1" aria-live="polite">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${photoUploadProgress}%` }} />
                    </div>
                    <p className="text-center text-[11px] text-muted-foreground">Enviando... {photoUploadProgress}%</p>
                  </div>
                )}
              </Card>
            )}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-sm">Identificação pessoal</CardTitle>
                <span className="text-[11px] text-muted-foreground">Os campos com * são obrigatórios.</span>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="name">Nome completo *</Label>
                  <Input {...pessoalForm.register('name')} />
                  {pessoalForm.formState.errors.name && (
                    <p className="text-xs text-destructive">{pessoalForm.formState.errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cpf">CPF<Opt /></Label>
                  <MaskedInput mask="cpf" placeholder="000.000.000-00" {...pessoalForm.register('cpf')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rg">RG<Opt /></Label>
                  <MaskedInput mask="rg" placeholder="00.000.000-0" {...pessoalForm.register('rg')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="birthDate">Data de nascimento<Opt /></Label>
                  <Input type="date" {...pessoalForm.register('birthDate')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sex">Sexo<Opt /></Label>
                  <Select
                    value={pessoalForm.watch('sex') ?? ''}
                    onValueChange={(v) => pessoalForm.setValue('sex', v as 'M' | 'F' | 'outro')}
                  >
                    <SelectTrigger id="sex" className="w-full"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Masculino</SelectItem>
                      <SelectItem value="F">Feminino</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nationality">Nacionalidade<Opt /></Label>
                  <Input placeholder="Brasileiro(a)" {...pessoalForm.register('nationality')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="maritalStatus">Estado civil<Opt /></Label>
                  <Input placeholder="Solteiro(a), Casado(a)..." {...pessoalForm.register('maritalStatus')} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Contato & acesso</CardTitle>
                <p className="text-xs text-muted-foreground">
                  O e-mail e a senha cadastrados aqui serão usados pelo professor para acessar o sistema.
                </p>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="phone">Telefone<Opt /></Label>
                  <MaskedInput mask="phone" placeholder="(00) 00000-0000" {...pessoalForm.register('phone')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="email">Email *</Label>
                  <Input type="email" {...pessoalForm.register('email')} />
                  {pessoalForm.formState.errors.email && (
                    <p className="text-xs text-destructive">{pessoalForm.formState.errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="password">{isEdit ? 'Nova senha' : 'Senha *'}{isEdit && <Opt />}</Label>
                  <PasswordInput placeholder="Mínimo 8 caracteres" {...pessoalForm.register('password')} />
                  {pessoalForm.formState.errors.password && (
                    <p className="text-xs text-destructive">{pessoalForm.formState.errors.password.message}</p>
                  )}
                  {isEdit && (
                    <p className="text-xs text-muted-foreground">Deixe em branco para não alterar</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" disabled={createTeacher.isPending || updateTeacher.isPending}>
                {createTeacher.isPending || updateTeacher.isPending
                  ? 'Salvando...'
                  : isEdit ? 'Salvar dados pessoais' : 'Cadastrar professor'}
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* ── Aba 2: Endereço ────────────────────────────────────────────── */}
        <TabsContent value="endereco">
          <form onSubmit={enderecoForm.handleSubmit(onSaveEndereco)} className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Endereço</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="addressCep">CEP<Opt /></Label>
                  <MaskedInput mask="cep" placeholder="00000-000" {...enderecoForm.register('addressCep')} />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="addressStreet">Logradouro<Opt /></Label>
                  <Input placeholder="Rua, Avenida..." {...enderecoForm.register('addressStreet')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addressNumber">Número<Opt /></Label>
                  <Input {...enderecoForm.register('addressNumber')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addressComplement">Complemento<Opt /></Label>
                  <Input placeholder="Apto, Bloco..." {...enderecoForm.register('addressComplement')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addressNeighborhood">Bairro<Opt /></Label>
                  <Input {...enderecoForm.register('addressNeighborhood')} />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="addressCity">Cidade<Opt /></Label>
                  <Input {...enderecoForm.register('addressCity')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addressState">Estado (UF)<Opt /></Label>
                  <Input maxLength={2} placeholder="CE" {...enderecoForm.register('addressState')} />
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateTeacher.isPending}>
                {updateTeacher.isPending ? 'Salvando...' : 'Salvar endereço'}
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* ── Aba 3: Dados Profissionais ─────────────────────────────────── */}
        <TabsContent value="profissional">
          <form onSubmit={profissionalForm.handleSubmit(onSaveProfissional)} className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Dados profissionais</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="teacher-position">Cargo / Função<Opt /></Label>
                  <Input id="teacher-position" placeholder="Professor, Coordenador, Auxiliar..." {...profissionalForm.register('position')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-contract-type">Tipo de contrato<Opt /></Label>
                  <Select
                    value={profissionalForm.watch('contractType') ?? ''}
                    onValueChange={(v) => profissionalForm.setValue('contractType', v as any)}
                  >
                    <SelectTrigger id="teacher-contract-type" className="w-full"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(CONTRACT_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-workload">Carga horária<Opt /></Label>
                  <Input id="teacher-workload" placeholder="Ex: 40h/semana" {...profissionalForm.register('workload')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-work-shift">Turno<Opt /></Label>
                  <Select
                    value={profissionalForm.watch('workShift') ?? ''}
                    onValueChange={(v) => profissionalForm.setValue('workShift', v as any)}
                  >
                    <SelectTrigger id="teacher-work-shift" className="w-full"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(WORK_SHIFT_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-employment-status">Situação</Label>
                  <Select
                    value={profissionalForm.watch('employmentStatus') ?? 'ativo'}
                    onValueChange={(v) => profissionalForm.setValue('employmentStatus', v as any)}
                  >
                    <SelectTrigger id="teacher-employment-status" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(EMPLOYMENT_STATUS_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2 space-y-2 pt-2 border-t">
                  <Label>Disponibilidade de dias da semana<Opt /></Label>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABLE_DAY_OPTIONS.map((day) => {
                      const selected = (profissionalForm.watch('availableDays') ?? []).includes(day.value)
                      return (
                        <Button
                          key={day.value}
                          type="button"
                          size="sm"
                          variant={selected ? 'default' : 'outline'}
                          onClick={() => {
                            const current = profissionalForm.getValues('availableDays') ?? []
                            const next = selected
                              ? current.filter((d) => d !== day.value)
                              : [...current, day.value]
                            profissionalForm.setValue('availableDays', next, { shouldDirty: true })
                          }}
                        >
                          {day.label}
                        </Button>
                      )
                    })}
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <Label>Turnos disponíveis<Opt /></Label>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(WORK_SHIFT_LABELS).map(([value, label]) => {
                      const selected = (profissionalForm.watch('availableShifts') ?? []).includes(value)
                      return (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={selected ? 'default' : 'outline'}
                          onClick={() => {
                            const current = profissionalForm.getValues('availableShifts') ?? []
                            const next = selected
                              ? current.filter((s) => s !== value)
                              : [...current, value]
                            profissionalForm.setValue('availableShifts', next, { shouldDirty: true })
                          }}
                        >
                          {label}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateTeacher.isPending}>
                {updateTeacher.isPending ? 'Salvando...' : 'Salvar dados profissionais'}
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* ── Aba 4: Formação Acadêmica ──────────────────────────────────── */}
        <TabsContent value="formacao">
          <form onSubmit={formacaoForm.handleSubmit(onSaveFormacao)} className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Formação acadêmica</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="teacher-education-level">Escolaridade<Opt /></Label>
                  <Input id="teacher-education-level" placeholder="Superior completo, Pós-graduação..." {...formacaoForm.register('educationLevel')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-degree">Curso de formação<Opt /></Label>
                  <Input id="teacher-degree" placeholder="Licenciatura em Matemática..." {...formacaoForm.register('degree')} />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="teacher-institution">Instituição<Opt /></Label>
                  <Input id="teacher-institution" placeholder="Nome da universidade / faculdade" {...formacaoForm.register('institution')} />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="teacher-professional-registry">Registro profissional<Opt /></Label>
                  <Input id="teacher-professional-registry" placeholder="CREA, CREF, CRP, etc." {...formacaoForm.register('professionalRegistry')} />
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateTeacher.isPending}>
                {updateTeacher.isPending ? 'Salvando...' : 'Salvar formação'}
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* ── Aba 5: Disciplinas ───────────────────────────────────────── */}
        <TabsContent value="disciplinas">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Disciplinas que leciona</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {subjects.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Nenhuma disciplina cadastrada na escola ainda.
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Cadastre as disciplinas primeiro para poder vinculá-las aos professores.
                  </p>
                  <Link to="/subjects" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                    Ir para Disciplinas
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor="teacher-subject">Adicionar disciplina</Label>
                    <Select
                      value={subjectToAdd}
                      onValueChange={(v) => v && setSubjectToAdd(v)}
                      items={subjects
                        .filter((s) => !teacher?.subjects?.some((ts) => ts.id === s.id))
                        .map((s) => ({ value: s.id, label: s.name }))}
                    >
                      <SelectTrigger aria-label="Selecionar disciplina" className="w-full">
                        <SelectValue placeholder="Selecionar disciplina" />
                      </SelectTrigger>
                      <SelectContent>
                        {subjects
                          .filter((s) => !teacher?.subjects?.some((ts) => ts.id === s.id))
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                        {subjects.length > 0 && teacher?.subjects?.length === subjects.length && (
                          <SelectItem value="__none" disabled>Nenhuma disciplina disponível</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    disabled={!subjectToAdd || addSubject.isPending}
                    onClick={() => {
                      if (!subjectToAdd) return
                      addSubject.mutate(subjectToAdd, {
                        onSuccess: () => {
                          toast.success('Disciplina vinculada')
                          setSubjectToAdd('')
                        },
                        onError: () => toast.error('Erro ao vincular disciplina'),
                      })
                    }}
                  >
                    {addSubject.isPending ? 'Adicionando...' : 'Adicionar'}
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {(!teacher?.subjects || teacher.subjects.length === 0) && (
                  <p className="text-xs text-muted-foreground w-full text-center py-6">
                    Nenhuma disciplina vinculada ainda
                  </p>
                )}
                {teacher?.subjects?.map((subject) => (
                  <Badge key={subject.id} variant="secondary" className="gap-2 pr-1.5 py-1">
                    {subject.name}
                    <button
                      type="button"
                      className="rounded-full p-0.5 hover:bg-muted-foreground/20 cursor-pointer"
                      aria-label={`Remover disciplina ${subject.name}`}
                      onClick={() => removeSubject.mutate(subject.id, {
                        onSuccess: () => toast.success('Disciplina removida'),
                        onError: () => toast.error('Erro ao remover disciplina'),
                      })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Aba 6: Documentos ─────────────────────────────────────────── */}
        <TabsContent value="documentos">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">Documentos e anexos</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="h-8 text-xs px-2 rounded-md border"
                    style={{ border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                  >
                    <option value="diploma">Diploma</option>
                    <option value="certificado">Certificado</option>
                    <option value="registro">Registro Profissional</option>
                    <option value="outros">Outros</option>
                  </select>
                  <Button size="sm" variant="outline" onClick={() => docInputRef.current?.click()} disabled={uploadDocument.isPending}>
                    <Upload className="h-3.5 w-3.5" />
                    {uploadDocument.isPending ? 'Enviando...' : 'Anexar'}
                  </Button>
                  <input ref={docInputRef} type="file" accept=".pdf,image/*" className="hidden" onChange={handleDocUpload} />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {uploadDocument.isPending && (
                <div className="space-y-1" aria-live="polite">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${docUploadProgress}%` }} />
                  </div>
                  <p className="text-[11px] text-muted-foreground">Enviando documento... {docUploadProgress}%</p>
                </div>
              )}
              {(!documents || documents.length === 0) && (
                <p className="text-xs text-muted-foreground text-center py-8">Nenhum documento anexado</p>
              )}
              {documents?.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-2 border rounded-sm px-3 py-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div>
                      <p className="text-sm">{doc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {DOCUMENT_TYPE_LABELS[doc.type] ?? doc.type}
                        {doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(0)} KB` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" className="text-xs" onClick={() => window.open(doc.fileUrl, '_blank')}>
                      Ver
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir documento ${doc.name}`}
                      onClick={() => deleteDocument.mutate(doc.id, {
                        onSuccess: () => toast.success('Documento removido'),
                        onError: () => toast.error('Erro ao remover documento'),
                      })}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Aba 7: Dados Financeiros ───────────────────────────────────── */}
        <TabsContent value="financeiro" className="space-y-4">
          <form onSubmit={financeiroForm.handleSubmit(onSaveFinanceiro)} className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Dados bancários</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="teacher-bank">Banco<Opt /></Label>
                  <Input id="teacher-bank" placeholder="Ex: Banco do Brasil, Itaú..." {...financeiroForm.register('bank')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-agency">Agência<Opt /></Label>
                  <Input id="teacher-agency" placeholder="0000" {...financeiroForm.register('agency')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-account-number">Número da conta<Opt /></Label>
                  <Input id="teacher-account-number" placeholder="00000-0" {...financeiroForm.register('accountNumber')} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="teacher-account-type">Tipo de conta<Opt /></Label>
                  <Input id="teacher-account-type" placeholder="Corrente, Poupança..." {...financeiroForm.register('accountType')} />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="teacher-pix-key">Chave PIX<Opt /></Label>
                  <Input id="teacher-pix-key" placeholder="CPF, e-mail, telefone ou chave aleatória" {...financeiroForm.register('pixKey')} />
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateTeacher.isPending}>
                {updateTeacher.isPending ? 'Salvando...' : 'Salvar dados bancários'}
              </Button>
            </div>
          </form>

          <form onSubmit={senhaForm.handleSubmit(onChangeSenha)} className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Alterar senha</CardTitle></CardHeader>
              <CardContent className="max-w-sm">
                <div className="space-y-1">
                  <Label htmlFor="teacher-new-password">Nova senha</Label>
                  <PasswordInput id="teacher-new-password" placeholder="Mínimo 8 caracteres" {...senhaForm.register('password')} />
                  {senhaForm.formState.errors.password && (
                    <p className="text-xs text-destructive">{senhaForm.formState.errors.password.message}</p>
                  )}
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end">
              <Button type="submit" disabled={changePassword.isPending}>
                {changePassword.isPending ? 'Alterando...' : 'Alterar senha'}
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  )
}
