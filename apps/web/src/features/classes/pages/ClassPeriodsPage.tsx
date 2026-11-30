import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock3, GraduationCap, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  useClassPeriods,
  useCreateClassPeriodsBatch,
  useUpdateClassPeriod,
  useDeleteClassPeriod,
  type ClassPeriod,
} from '../hooks/useClasses'
import { useEducationLevels, EDUCATION_LEVEL_TYPE_LABELS, EDUCATION_MODALITY_LABELS } from '../../educationLevels/hooks/useEducationLevels'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog'
import { Skeleton } from '../../../components/ui/skeleton'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Checkbox } from '../../../components/ui/checkbox'

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Formato HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Formato HH:MM'),
  order: z.coerce.number().int().min(1, 'Ordem obrigatória'),
}).refine((data) => data.endTime > data.startTime, {
  message: 'O horário de término deve ser posterior ao horário de início.',
  path: ['endTime'],
})

type FormData = z.infer<typeof schema>

const SHIFT_OPTIONS = [
  { value: 'matutino', label: 'Manhã', start: '07:30' },
  { value: 'vespertino', label: 'Tarde', start: '13:30' },
  { value: 'noturno', label: 'Noite', start: '18:30' },
  { value: 'integral', label: 'Integral', start: '07:30' },
]

function toMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function toTime(value: number) {
  const normalized = value % (24 * 60)
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`
}

function ordinal(value: number) {
  return `${value}º tempo`
}

export function ClassPeriodsPage() {
  const { data: periods, isLoading } = useClassPeriods()
  const { data: educationLevels = [] } = useEducationLevels()
  const createBatchMutation = useCreateClassPeriodsBatch()
  const updateMutation = useUpdateClassPeriod()
  const deleteMutation = useDeleteClassPeriod()

  const createBatchApiMutation = useApiMutation({
    mutationFn: (data: FormData[]) => createBatchMutation.mutateAsync(data),
    successMessage: (data) => `${data.length} períodos de aula criados`,
    onSuccess: () => handleWizardClose(),
  })

  const updateApiMutation = useApiMutation({
    mutationFn: (vars: { id: string; data: Partial<FormData> }) => updateMutation.mutateAsync(vars),
    successMessage: 'Período de aula atualizado',
    onSuccess: () => handleClose(),
  })

  const deleteApiMutation = useApiMutation({
    mutationFn: (id: string) => deleteMutation.mutateAsync(id),
    successMessage: 'Período removido',
    onSuccess: () => setDeleteTarget(null),
    onError: () => setDeleteTarget(null),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState(0)
  const [wizardLevelId, setWizardLevelId] = useState('')
  const [wizardShift, setWizardShift] = useState('matutino')
  const [wizardStart, setWizardStart] = useState('07:30')
  const [wizardDuration, setWizardDuration] = useState(50)
  const [wizardBreak, setWizardBreak] = useState(10)
  const [wizardCount, setWizardCount] = useState(5)
  const [wizardHasRecess, setWizardHasRecess] = useState(true)
  const [wizardRecessAfter, setWizardRecessAfter] = useState(2)
  const [wizardRecessDuration, setWizardRecessDuration] = useState(20)
  const [editing, setEditing] = useState<ClassPeriod | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', startTime: '07:30', endTime: '08:20', order: 1 },
  })

  const selectedWizardLevel = educationLevels.find((level) => level.id === wizardLevelId)
  const wizardSuggestion = selectedWizardLevel?.type === 'infantil_creche' || selectedWizardLevel?.type === 'infantil_pre_escola'
    ? 4
    : selectedWizardLevel?.type === 'fundamental_1' || selectedWizardLevel?.type === 'fundamental_2'
      ? 5
      : 6

  const wizardPreview = useMemo(() => {
    const firstOrder = Math.max(0, ...(periods ?? []).map((period) => period.order)) + 1
    const start = toMinutes(wizardStart)
    return Array.from({ length: Math.max(1, Math.min(30, wizardCount)) }, (_, index) => {
      const recessesBefore = wizardHasRecess && index >= wizardRecessAfter ? wizardRecessDuration : 0
      const periodStart = start + index * (wizardDuration + wizardBreak) + recessesBefore
      return {
        name: ordinal(index + 1),
        startTime: toTime(periodStart),
        endTime: toTime(periodStart + wizardDuration),
        order: firstOrder + index,
      }
    })
  }, [periods, wizardStart, wizardDuration, wizardBreak, wizardCount, wizardHasRecess, wizardRecessAfter, wizardRecessDuration])

  function handleCreate() {
    setWizardStep(0)
    setWizardLevelId('')
    setWizardShift('matutino')
    setWizardStart('07:30')
    setWizardDuration(50)
    setWizardBreak(10)
    setWizardCount(5)
    setWizardHasRecess(true)
    setWizardRecessAfter(2)
    setWizardRecessDuration(20)
    setWizardOpen(true)
  }

  function handleWizardClose() {
    setWizardOpen(false)
    setWizardStep(0)
  }

  function chooseShift(value: string) {
    setWizardShift(value)
    const option = SHIFT_OPTIONS.find((shift) => shift.value === value)
    if (option) setWizardStart(option.start)
  }

  function chooseLevel(value: string) {
    setWizardLevelId(value)
    const level = educationLevels.find((item) => item.id === value)
    if (level) setWizardCount(level.type.startsWith('infantil') ? 4 : level.type.startsWith('fundamental') ? 5 : 6)
  }

  function submitWizard() {
    createBatchApiMutation.mutate(wizardPreview)
  }

  function handleEdit(period: ClassPeriod) {
    setEditing(period)
    reset({
      name: period.name,
      startTime: period.startTime,
      endTime: period.endTime,
      order: period.order,
    })
    setDialogOpen(true)
  }

  function handleClose() {
    setDialogOpen(false)
    setEditing(undefined)
    reset({ name: '', startTime: '07:30', endTime: '08:20', order: 1 })
  }

  function onSubmit(data: FormData) {
    updateApiMutation.mutate({ id: editing!.id, data })
  }

  const isPending = updateApiMutation.isPending
  const sorted = [...(periods ?? [])].sort((a, b) => a.order - b.order)

  return (
    <div className="space-y-5">
      <PageHead
        title="Tempos de aula"
        subtitle="Monte todos os tempos da grade em poucos passos, escolhendo turno, duração e intervalo."
        actions={
          <Button size="sm" onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-1" />
            Montar grade
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {sorted.length} períodos cadastrados
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Nenhum período cadastrado ainda.
              </p>
              <Button
                variant="link"
                size="sm"
                className="mt-1"
                onClick={handleCreate}
              >
                Cadastrar agora
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Ordem</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Fim</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((period) => (
                  <TableRow key={period.id}>
                    <TableCell className="text-muted-foreground">{period.order}</TableCell>
                    <TableCell className="font-medium">{period.name}</TableCell>
                    <TableCell className="font-mono text-sm">{period.startTime}</TableCell>
                    <TableCell className="font-mono text-sm">{period.endTime}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => handleEdit(period)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Excluir" onClick={() => setDeleteTarget(period.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={wizardOpen} onOpenChange={(open) => !open && handleWizardClose()}>
        <DialogContent className="max-h-[calc(100vh-1rem)] w-[calc(100vw-1rem)] max-w-2xl overflow-y-auto p-4 sm:max-h-[90vh] sm:w-full sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Montar períodos de aula
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Responda três perguntas e gere todos os tempos da grade de uma vez.
            </p>
          </DialogHeader>

          <div className="flex min-w-0 items-center gap-1 py-1 sm:gap-2">
            {['Contexto', 'Horários', 'Revisão'].map((label, index) => (
              <div key={label} className="flex flex-1 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${wizardStep >= index ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  {wizardStep > index ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </div>
                <span className={`hidden text-xs sm:inline ${wizardStep >= index ? 'font-medium' : 'text-muted-foreground'}`}>{label}</span>
                {index < 2 && <div className="h-px flex-1 bg-border" />}
              </div>
            ))}
          </div>

          {wizardStep === 0 && (
            <div className="space-y-5 py-3">
              <div className="rounded-xl border bg-primary/5 p-4">
                <div className="flex items-start gap-3">
                  <GraduationCap className="mt-0.5 h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">Para qual etapa vamos montar a grade?</p>
                    <p className="mt-1 text-xs text-muted-foreground">Usaremos essa escolha para sugerir uma quantidade de tempos adequada.</p>
                  </div>
                </div>
                <Select value={wizardLevelId} onValueChange={(value) => value && chooseLevel(value)} items={educationLevels.map((level) => ({ value: level.id, label: `${level.name} · ${EDUCATION_LEVEL_TYPE_LABELS[level.type] ?? level.type}` }))}>
                  <SelectTrigger className="mt-4 w-full min-w-0"><SelectValue placeholder="Selecione o nível de ensino" /></SelectTrigger>
                  <SelectContent>
                    {educationLevels.map((level) => (
                      <SelectItem key={level.id} value={level.id}>
                        {level.name} · {EDUCATION_LEVEL_TYPE_LABELS[level.type] ?? level.type}
                        {level.modality ? ` · ${EDUCATION_MODALITY_LABELS[level.modality] ?? level.modality}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Qual turno será usado?</Label>
                <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
                  {SHIFT_OPTIONS.map((option) => (
                    <Button key={option.value} type="button" variant={wizardShift === option.value ? 'default' : 'outline'} className="h-auto min-w-0 w-full justify-center px-2 py-3 text-sm" onClick={() => chooseShift(option.value)}>
                      <Clock3 className="mr-2 h-4 w-4" />{option.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizardStep === 1 && (
            <div className="space-y-5 py-3">
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="font-medium">Como funciona o tempo de aula?</p>
                <p className="mt-1 text-xs text-muted-foreground">Defina o primeiro horário, a duração de cada aula, o intervalo entre elas e quantos tempos existirão.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="space-y-1"><Label htmlFor="wizard-start">Primeiro início</Label><Input id="wizard-start" type="time" value={wizardStart} onChange={(event) => setWizardStart(event.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor="wizard-count">Quantidade de tempos</Label><Input id="wizard-count" type="number" min={1} max={30} value={wizardCount} onChange={(event) => { const next = Number(event.target.value) || 1; setWizardCount(next); setWizardRecessAfter((current) => Math.min(current, Math.max(1, next - 1))) }} /></div>
                <div className="space-y-1"><Label htmlFor="wizard-duration">Duração de cada aula (minutos)</Label><Input id="wizard-duration" type="number" min={10} max={180} value={wizardDuration} onChange={(event) => setWizardDuration(Number(event.target.value) || 10)} /></div>
                <div className="space-y-1"><Label htmlFor="wizard-break">Intervalo entre aulas (minutos)</Label><Input id="wizard-break" type="number" min={0} max={60} value={wizardBreak} onChange={(event) => setWizardBreak(Number(event.target.value) || 0)} /></div>
              </div>
              <div className="rounded-xl border p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <Checkbox checked={wizardHasRecess} onCheckedChange={(checked) => setWizardHasRecess(checked === true)} />
                  <span>
                    <span className="block text-sm font-medium">Há intervalo de lanche/recreio?</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">Adiciona uma pausa maior no meio do turno, além do intervalo comum entre aulas.</span>
                  </span>
                </label>
                {wizardHasRecess && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
                    <div className="space-y-1">
                      <Label htmlFor="wizard-recess-after">Depois de qual tempo?</Label>
                      <Select value={String(wizardRecessAfter)} onValueChange={(value) => value && setWizardRecessAfter(Number(value))} items={Array.from({ length: Math.max(1, wizardCount - 1) }, (_, index) => ({ value: String(index + 1), label: `Depois do ${ordinal(index + 1)}` }))}>
                        <SelectTrigger id="wizard-recess-after" className="w-full min-w-0"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: Math.max(1, wizardCount - 1) }, (_, index) => <SelectItem key={index + 1} value={String(index + 1)}>Depois do {ordinal(index + 1)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label htmlFor="wizard-recess-duration">Duração do intervalo (minutos)</Label><Input id="wizard-recess-duration" type="number" min={5} max={120} value={wizardRecessDuration} onChange={(event) => setWizardRecessDuration(Number(event.target.value) || 5)} /></div>
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Turno escolhido: <strong>{SHIFT_OPTIONS.find((option) => option.value === wizardShift)?.label}</strong>. A pausa de lanche será incluída automaticamente na prévia.</p>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4 py-3">
              <div className="rounded-xl border bg-primary/5 p-4">
                <p className="font-medium">Tudo pronto para criar {wizardPreview.length} períodos</p>
                <p className="mt-1 text-xs text-muted-foreground">{selectedWizardLevel?.name ?? 'Grade geral'} · {SHIFT_OPTIONS.find((option) => option.value === wizardShift)?.label} · {wizardDuration} min por aula · {wizardBreak} min entre aulas{wizardHasRecess ? ` · ${wizardRecessDuration} min de lanche após o ${ordinal(wizardRecessAfter)}` : ''}</p>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-lg border">
                {wizardPreview.map((period) => (
                  <div key={period.order} className="flex items-center justify-between border-b px-4 py-2.5 text-sm last:border-0">
                    <span className="font-medium">{period.name}</span>
                    <span className="font-mono text-muted-foreground">{period.startTime}–{period.endTime}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Os períodos serão adicionados depois dos {periods?.length ?? 0} já existentes. Você poderá ajustar qualquer um individualmente depois.</p>
            </div>
          )}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => wizardStep === 0 ? handleWizardClose() : setWizardStep((step) => step - 1)}>
              <ArrowLeft className="mr-1.5 h-4 w-4" />{wizardStep === 0 ? 'Cancelar' : 'Voltar'}
            </Button>
            {wizardStep < 2 ? (
              <Button type="button" className="w-full sm:w-auto" onClick={() => setWizardStep((step) => step + 1)} disabled={wizardStep === 0 && educationLevels.length > 0 && !wizardLevelId}>
                Continuar<ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" className="w-full sm:w-auto" onClick={submitWizard} disabled={createBatchApiMutation.isPending || wizardPreview.length === 0}>
                <Check className="mr-1.5 h-4 w-4" />{createBatchApiMutation.isPending ? 'Criando…' : 'Criar períodos'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar período de aula' : 'Novo período de aula'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="class-period-name">Nome *</Label>
              <Input id="class-period-name" placeholder="Ex: 1º Tempo" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="class-period-start">Início *</Label>
                <Input id="class-period-start" type="time" {...register('startTime')} />
                {errors.startTime && <p className="text-xs text-destructive">{errors.startTime.message}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="class-period-end">Fim *</Label>
                <Input id="class-period-end" type="time" {...register('endTime')} />
                {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="class-period-order">Ordem *</Label>
                <Input id="class-period-order" type="number" min={1} {...register('order')} />
                {errors.order && <p className="text-xs text-destructive">{errors.order.message}</p>}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button type="submit" disabled={isPending}>{isPending ? 'Salvando…' : 'Salvar'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onConfirm={() => {
          deleteApiMutation.mutate(deleteTarget!)
        }}
        onCancel={() => setDeleteTarget(null)}
        description="Este período será removido. Todos os horários da grade que usam este período também serão excluídos automaticamente."
      />
    </div>
  )
}
