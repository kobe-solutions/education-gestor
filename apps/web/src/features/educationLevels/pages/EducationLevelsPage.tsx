import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Plus, Pencil, Trash2, ChevronRight } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useDraftForm } from '../../../lib/useDraftForm'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  useEducationLevels,
  useCreateEducationLevel,
  useUpdateEducationLevel,
  useDeleteEducationLevel,
  EDUCATION_LEVEL_TYPE_LABELS,
  EDUCATION_MODALITY_LABELS,
} from '../hooks/useEducationLevels'
import type { EducationLevel } from '../hooks/useEducationLevels'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Badge } from '../../../components/ui/badge'
import { StatusBadge } from '../../../components/StatusBadge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { ConfirmDialog } from '../../../components/ConfirmDialog'

const LEVEL_TYPES = Object.entries(EDUCATION_LEVEL_TYPE_LABELS)
const MODALITIES = Object.entries(EDUCATION_MODALITY_LABELS)

const schema = z.object({
  type: z.string().min(1, 'Tipo obrigatório'),
  modality: z.string().optional(),
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres'),
})

type FormData = z.infer<typeof schema>

export function EducationLevelsPage() {
  const navigate = useNavigate()
  const { data: levels, isLoading } = useEducationLevels()
  const createMutation = useCreateEducationLevel()
  const updateMutation = useUpdateEducationLevel()
  const deleteMutation = useDeleteEducationLevel()
  let clearFormDraft = () => {}

  const createApiMutation = useApiMutation({
    mutationFn: (data: { type: string; modality?: string; name: string }) => createMutation.mutateAsync(data),
    successMessage: 'Nível criado com sucesso',
    onSuccess: () => { clearFormDraft(); handleClose() },
  })

  const updateApiMutation = useApiMutation({
    mutationFn: (vars: { id: string; data: { type: string; modality?: string; name: string } }) =>
      updateMutation.mutateAsync(vars),
    successMessage: 'Nível atualizado',
    onSuccess: () => { clearFormDraft(); handleClose() },
  })

  const deleteApiMutation = useApiMutation({
    mutationFn: (id: string) => deleteMutation.mutateAsync(id),
    successMessage: 'Nível removido',
    onSuccess: () => setDeleteTarget(null),
    onError: () => setDeleteTarget(null),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<EducationLevel | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const { register, handleSubmit, reset, setValue, watch, getValues, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: '', modality: '', name: '' },
  })
  const draft = useDraftForm({ watch, reset, getValues }, `education-level:${editing?.id ?? 'new'}`, dialogOpen)
  clearFormDraft = draft.clear

  const typeValue = watch('type')
  const modalityValue = watch('modality')

  function handleCreate() {
    setEditing(undefined)
    reset({ type: '', modality: '', name: '' })
    setDialogOpen(true)
  }

  function handleEdit(level: EducationLevel) {
    setEditing(level)
    reset({ type: level.type, modality: level.modality ?? '', name: level.name })
    setDialogOpen(true)
  }

  function handleClose() {
    setDialogOpen(false)
    setEditing(undefined)
    reset({ type: '', modality: '', name: '' })
  }

  function onSubmit(data: FormData) {
    const payload = {
      type: data.type,
      modality: data.modality || undefined,
      name: data.name,
    }

    if (editing) {
      updateApiMutation.mutate({ id: editing.id, data: payload })
    } else {
      createApiMutation.mutate(payload)
    }
  }

  const isPending = createApiMutation.isPending || updateApiMutation.isPending

  return (
    <div className="space-y-4">
      <PageHead
        title="Níveis de Ensino"
        subtitle="Organize os níveis e modalidades de ensino oferecidos pela escola."
        actions={
          <Button size="sm" onClick={handleCreate} data-testid="new-education-level-button">
            <Plus className="h-4 w-4" />
            Novo nível
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-normal text-muted-foreground">
            {levels?.length ?? 0} níveis cadastrados
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nome</TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tipo</TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Modalidade</TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Situação</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {levels?.map((level) => (
                  <TableRow key={level.id}>
                    <TableCell className="font-semibold text-foreground">{level.name}</TableCell>
                    <TableCell className="font-normal text-muted-foreground text-sm">
                      {EDUCATION_LEVEL_TYPE_LABELS[level.type] ?? level.type}
                    </TableCell>
                    <TableCell>
                      {level.modality
                        ? <Badge variant="outline" className="font-normal">{EDUCATION_MODALITY_LABELS[level.modality] ?? level.modality}</Badge>
                        : <span className="font-normal text-muted-foreground">—</span>
                      }
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={String(level.active)} kind="active" />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1 text-xs"
                          onClick={() => navigate(`/education-levels/${level.id}/series`)}
                        >
                          Ver séries
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => handleEdit(level)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Excluir" onClick={() => setDeleteTarget(level.id)}>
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

      <Dialog open={dialogOpen} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar nível' : 'Novo nível de ensino'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="education-level-type">Tipo *</Label>
              <Select value={typeValue} onValueChange={(v) => { if (v !== null) setValue('type', v) }}
                items={LEVEL_TYPES.map(([value, label]) => ({ value, label }))}>
                <SelectTrigger id="education-level-type" className="w-full">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {LEVEL_TYPES.map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.type && <p className="text-xs text-destructive">{errors.type.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="education-level-modality">Modalidade (opcional)</Label>
              <Select value={modalityValue ?? ''} onValueChange={(v) => { if (v !== null) setValue('modality', v === 'none' ? '' : v) }}
                items={[{ value: 'none', label: 'Nenhuma' }, ...MODALITIES.map(([value, label]) => ({ value, label }))]}>
                <SelectTrigger id="education-level-modality" className="w-full">
                  <SelectValue placeholder="Nenhuma modalidade específica" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma</SelectItem>
                  {MODALITIES.map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="education-level-name">Nome *</Label>
              <Input id="education-level-name" placeholder="Ex: Ensino Fundamental 1" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button type="submit" disabled={isPending}>{isPending ? 'Salvando...' : 'Salvar'}</Button>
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
        description="Todas as séries vinculadas a este nível também serão removidas. Esta ação não pode ser desfeita."
      />
    </div>
  )
}
