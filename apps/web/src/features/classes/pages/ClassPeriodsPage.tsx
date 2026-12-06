import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock3, GraduationCap, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useDraftForm } from '../../../lib/useDraftForm'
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

function WizardNumberInput({ id, label, value, min, max, onValueChange }: {
  id: string
  label: string
  value: number
  min: number
  max: number
  onValueChange: (value: number) => void
}) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  function handleChange(raw: string) {
    setDraft(raw)
    const parsed = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(parsed)) return
    onValueChange(parsed)
  }

  function handleBlur() {
    const parsed = Number(draft)
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)))
    setDraft(String(clamped))
    if (clamped !== value) onValueChange(clamped)
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        className="w-full"
        min={min}
        max={max}
        value={draft}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    </div>
  )
}

export function ClassPeriodsPage() {
  const { data: periods, isLoading } = useClassPeriods()
  const { data: educationLevels = [] } = useEducationLevels()
  const createBatchMutation = useCreateClassPeriodsBatch()
  const updateMutation = useUpdateClassPeriod()
  const deleteMutation = useDeleteClassPeriod()
  let clearFormDraft = () => {}

  const createBatchApiMutation = useApiMutation({
    mutationFn: (data: FormData[]) => createBatchMutation.mutateAsync(data),
    successMessage: (data) => `${data.length} tempos de aula criados`,
    onSuccess: () => handleWizardClose(),
  })

  const updateApiMutation = useApiMutation({
    mutationFn: (vars: { id: string; data: Partial<FormData> }) => updateMutation.mutateAsync(vars),
    successMessage: 'Período de aula atualizado',
    onSuccess: () => { clearFormDraft(); handleClose() },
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
  const [wizardCount, setWizardCount] = useState(5)
  const [wizardRecesses, setWizardRecesses] = useState<Array<{ after: number; duration: number }>>([
    { after: 2, duration: 20 },
  ])
  const [editing, setEditing] = useState<ClassPeriod | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const { register, handleSubmit, reset, watch, getValues, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', startTime: '07:30', endTime: '08:20', order: 1 },
  })
  const draft = useDraftForm({ watch, reset, getValues }, `class-period:${editing?.id ?? 'new'}`, dialogOpen)
  clearFormDraft = draft.clear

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
      const recessesBefore = wizardRecesses.reduce(
        (sum, recess) => (index >= recess.after ? sum + recess.duration : sum),
        0,
      )
      const periodStart = start + index * wizardDuration + recessesBefore
      return {
        name: ordinal(index + 1),
        startTime: toTime(periodStart),
        endTime: toTime(periodStart + wizardDuration),
        order: firstOrder + index,
      }
    })
  }, [periods, wizardStart, wizardDuration, wizardCount, wizardRecesses])

  function handleCreate() {
    setWizardStep(0)
    setWizardLevelId('')
    setWizardShift('matutino')
    setWizardStart('07:30')
    setWizardDuration(50)
    setWizardCount(5)
    setWizardRecesses([{ after: 2, duration: 20 }])
    setWizardOpen(true)
  }

  function updateRecessCount(nextCount: number) {
    const maxRecesses = Math.max(0, wizardCount - 1)
    const clamped = Math.max(0, Math.min(maxRecesses, nextCount))
    setWizardRecesses((current) => {
      if (clamped <= current.length) return current.slice(0, clamped)
      const next = [...current]
      while (next.length < clamped) {
        const prevAfter = next[next.length - 1]?.after ?? 0
        next.push({
          after: Math.min(Math.max(1, wizardCount - 1), prevAfter + 2),
          duration: 20,
        })
      }
      return next
    })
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
            <Plus className="h-4 w-4" />
            Montar grade
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {sorted.length} tempos cadastrados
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
                Nenhum tempo cadastrado ainda.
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
              Montar tempos de aula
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
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  {SHIFT_OPTIONS.map((option) => (
                    <Button key={option.value} type="button" variant={wizardShift === option.value ? 'default' : 'outline'} className="h-10 min-w-0 w-full justify-center px-3 text-sm" onClick={() => chooseShift(option.value)}>
                      <Clock3 className="h-4 w-4 shrink-0" />
                      <span>{option.label}</span>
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
                <p className="mt-1 text-xs text-muted-foreground">Defina o primeiro horário, a duração de cada aula, quantos tempos existirão e a quantidade de intervalos.</p>
              </div>
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0 space-y-1.5"><Label htmlFor="wizard-start">Primeiro início</Label><Input id="wizard-start" type="time" className="w-full" value={wizardStart} onChange={(event) => setWizardStart(event.target.value)} /></div>
                <WizardNumberInput
                  id="wizard-count"
                  label="Quantidade de tempos"
                  value={wizardCount}
                  min={1}
                  max={30}
                  onValueChange={(next) => {
                    const count = Math.max(1, Math.min(30, Math.round(next)))
                    setWizardCount(count)
                    setWizardRecesses((current) =>
                      current
                        .slice(0, Math.max(0, count - 1))
                        .map((recess) => ({ ...recess, after: Math.min(recess.after, Math.max(1, count - 1)) })),
                    )
                  }}
                />
                <WizardNumberInput
                  id="wizard-duration"
                  label="Duração da aula (min)"
                  value={wizardDuration}
                  min={10}
                  max={180}
                  onValueChange={setWizardDuration}
                />
                <WizardNumberInput
                  id="wizard-recess-count"
                  label="Quantidade de intervalos"
                  value={wizardRecesses.length}
                  min={0}
                  max={Math.max(0, wizardCount - 1)}
                  onValueChange={updateRecessCount}
                />
              </div>
              {wizardRecesses.length > 0 && (
                <div className="space-y-3 rounded-xl border p-4">
                  <p className="text-sm font-medium">Configuração dos intervalos</p>
                  {wizardRecesses.map((recess, idx) => (
                    <div key={idx} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 sm:gap-4">
                      <div className="min-w-0 space-y-1.5">
                        <Label htmlFor={`wizard-recess-after-${idx}`}>
                          {wizardRecesses.length > 1 ? `Intervalo ${idx + 1}: depois de qual tempo?` : 'Depois de qual tempo?'}
                        </Label>
                        <Select
                          value={String(recess.after)}
                          onValueChange={(value) => {
                            if (!value) return
                            const after = Number(value)
                            setWizardRecesses((current) =>
                              current.map((item, itemIdx) => (itemIdx === idx ? { ...item, after } : item)),
                            )
                          }}
                          items={Array.from({ length: Math.max(1, wizardCount - 1) }, (_, index) => ({
                            value: String(index + 1),
                            label: `Após ${ordinal(index + 1)}`,
                          }))}
                        >
                          <SelectTrigger id={`wizard-recess-after-${idx}`} className="w-full min-w-0"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: Math.max(1, wizardCount - 1) }, (_, index) => (
                              <SelectItem key={index + 1} value={String(index + 1)}>Após {ordinal(index + 1)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <WizardNumberInput
                        id={`wizard-recess-duration-${idx}`}
                        label={wizardRecesses.length > 1 ? `Duração do intervalo ${idx + 1} (min)` : 'Duração do intervalo (min)'}
                        value={recess.duration}
                        min={5}
                        max={120}
                        onValueChange={(duration) => {
                          setWizardRecesses((current) =>
                            current.map((item, itemIdx) => (itemIdx === idx ? { ...item, duration } : item)),
                          )
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">Turno escolhido: <strong>{SHIFT_OPTIONS.find((option) => option.value === wizardShift)?.label}</strong>. {wizardRecesses.length > 0 ? 'Os intervalos serão incluídos automaticamente na prévia.' : 'Nenhum intervalo configurado.'}</p>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4 py-3">
              <div className="rounded-xl border bg-primary/5 p-4">
                <p className="font-medium">Tudo pronto para criar {wizardPreview.length} tempos</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedWizardLevel?.name ?? 'Grade geral'} · {SHIFT_OPTIONS.find((option) => option.value === wizardShift)?.label} · {wizardDuration} min por aula
                  {wizardRecesses.length > 0
                    ? ` · ${wizardRecesses.map((r) => `${r.duration} min após ${ordinal(r.after)}`).join(', ')}`
                    : ' · sem intervalos'}
                </p>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-lg border">
                {wizardPreview.map((period) => (
                  <div key={period.order} className="flex items-center justify-between border-b px-4 py-2.5 text-sm last:border-0">
                    <span className="font-medium">{period.name}</span>
                    <span className="font-mono text-muted-foreground">{period.startTime}–{period.endTime}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Os tempos serão adicionados depois dos {periods?.length ?? 0} já existentes. Você poderá ajustar qualquer um individualmente depois.</p>
            </div>
          )}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => wizardStep === 0 ? handleWizardClose() : setWizardStep((step) => step - 1)}>
              <ArrowLeft className="h-4 w-4" />{wizardStep === 0 ? 'Cancelar' : 'Voltar'}
            </Button>
            {wizardStep < 2 ? (
              <Button key="wizard-next" type="button" className="w-full sm:w-auto" onClick={() => setWizardStep((step) => step + 1)} disabled={wizardStep === 0 && educationLevels.length > 0 && !wizardLevelId}>
                Continuar<ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button key="wizard-submit" type="button" className="w-full sm:w-auto" onClick={submitWizard} disabled={createBatchApiMutation.isPending || wizardPreview.length === 0}>
                <Check className="h-4 w-4" />{createBatchApiMutation.isPending ? 'Criando…' : 'Criar tempos'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-md sm:w-full">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar tempo de aula' : 'Novo tempo de aula'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="class-period-name">Nome *</Label>
              <Input id="class-period-name" placeholder="Ex: 1º Tempo" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0 space-y-1">
                <Label htmlFor="class-period-start">Início *</Label>
                <Input id="class-period-start" type="time" className="w-full" {...register('startTime')} />
                {errors.startTime && <p className="text-xs text-destructive">{errors.startTime.message}</p>}
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor="class-period-end">Fim *</Label>
                <Input id="class-period-end" type="time" className="w-full" {...register('endTime')} />
                {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor="class-period-order">Ordem *</Label>
                <Input id="class-period-order" type="number" className="w-full" min={1} {...register('order')} />
                {errors.order && <p className="text-xs text-destructive">{errors.order.message}</p>}
              </div>
            </div>
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={handleClose}>Cancelar</Button>
              <Button type="submit" className="w-full sm:w-auto" disabled={isPending}>{isPending ? 'Salvando…' : 'Salvar'}</Button>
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
        description="Este tempo será removido. Todos os horários da grade que usam este tempo também serão excluídos automaticamente."
      />
    </div>
  )
}
