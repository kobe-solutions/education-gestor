import { useState, useRef } from 'react'
import { Plus, EyeOff, FileText, Receipt, Pencil, Layers, RotateCcw, Upload } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { toast } from '../../../lib/toast'
import { extractErrorMessage } from '../../../lib/errors'
import { useTuitions, useRegisterPayment, useReversePayment, useUploadTuitionBoleto, useUploadTuitionReceipt } from '../hooks/useFinancial'
import { TuitionCreateDialog } from '../components/TuitionCreateDialog'
import { TuitionBulkDialog } from '../components/TuitionBulkDialog'
import { TuitionEditDialog } from '../components/TuitionEditDialog'
import { UpcomingTuitions } from '../components/UpcomingTuitions'
import { TuitionStatusBadge } from '../components/TuitionStatusBadge'
import { fmtBRL, formatDateBR } from '../../../lib/format'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { useFinancialBlocked } from '../../../lib/useFinancialBlocked'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { DateInput } from '../../../components/ui/date-input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog'
import { SearchInput } from '../../../components/SearchInput'
import { DataTable, type Column } from '../../../components/DataTable'
import type { Tuition } from '@education-gestor/types'

const PAGE_SIZE = 15

export function TuitionsPage() {
  const { blocked: financialBlocked } = useFinancialBlocked()
  const [page, setPage] = useState(1)
  const [classFilter, setClassFilter] = useState<string>('all')
  const [sortColumn, setSortColumn] = useState<string | null>('dueDate')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>('asc')
  const [searchParams, setSearchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') ?? 'all'
  const search = searchParams.get('q') ?? ''
  const dateFrom = searchParams.get('dateFrom') ?? ''
  const dateTo = searchParams.get('dateTo') ?? ''
  const { data: tuitionsData, isLoading } = useTuitions({ page, limit: PAGE_SIZE, status: statusFilter })
  const tuitions = tuitionsData?.data
  const total = tuitionsData?.total ?? 0
  const classOptions = tuitionsData?.classes ?? []
  const payMutation = useRegisterPayment()
  const reverseMutation = useReversePayment()

  const payApiMutation = useApiMutation({
    mutationFn: (id: string) => payMutation.mutateAsync(id),
    successMessage: 'Pagamento registrado',
    onSuccess: () => setConfirmPay(null),
    onError: () => setConfirmPay(null),
  })

  const reverseApiMutation = useApiMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => reverseMutation.mutateAsync({ id, reason }),
    successMessage: 'Pagamento estornado com sucesso',
    onSuccess: () => {
      setConfirmReverse(null)
      setReverseReason('')
    },
    onError: () => setConfirmReverse(null),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false)
  const [confirmPay, setConfirmPay] = useState<Tuition | null>(null)
  const [confirmReverse, setConfirmReverse] = useState<Tuition | null>(null)
  const [reverseReason, setReverseReason] = useState('')
  const [editTarget, setEditTarget] = useState<Tuition | null>(null)

  const filtered = tuitions?.filter((t) => {
    const matchesSearch = !search || (t as Tuition & { studentName?: string }).studentName?.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter
    const matchesDateFrom = !dateFrom || t.dueDate >= dateFrom
    const matchesDateTo = !dateTo || t.dueDate <= dateTo
    const matchesClass =
      classFilter === 'all' ||
      t.classIds?.includes(classFilter) ||
      t.classId === classFilter
    return matchesSearch && matchesStatus && matchesDateFrom && matchesDateTo && matchesClass
  }) ?? []

  function handleSortChange(column: string, direction: 'asc' | 'desc' | null) {
    setSortColumn(direction ? column : null)
    setSortDirection(direction)
    setPage(1)
  }

  function handlePay(tuition: Tuition) {
    payApiMutation.mutate(tuition.id)
  }

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const uploadBoleto = useUploadTuitionBoleto()
  const uploadReceipt = useUploadTuitionReceipt()
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  function handleBoletoUpload(tuitionId: string, file: File) {
    setUploadProgress(0)
    uploadBoleto.mutate({ id: tuitionId, file, onProgress: setUploadProgress }, {
      onSuccess: () => toast.success('Boleto anexado'),
      onError: (err) => toast.error(extractErrorMessage(err, 'Erro ao anexar boleto')),
      onSettled: () => setUploadProgress(null),
    })
  }

  function handleReceiptUpload(tuitionId: string, file: File) {
    setUploadProgress(0)
    uploadReceipt.mutate({ id: tuitionId, file, onProgress: setUploadProgress }, {
      onSuccess: () => toast.success('Comprovante anexado'),
      onError: (err) => toast.error(extractErrorMessage(err, 'Erro ao anexar comprovante')),
      onSettled: () => setUploadProgress(null),
    })
  }

  const columns: Column<Tuition & { studentName?: string }>[] = [
    {
      key: 'studentId',
      label: 'Aluno',
      render: (t) => (
        <Link
          to={`/students/${t.studentId}`}
          className="font-semibold hover:underline"
          style={{ color: 'hsl(var(--primary))' }}
          onClick={(e) => e.stopPropagation()}
        >
          {t.studentName ?? t.studentId}
        </Link>
      ),
    },
    {
      key: 'className',
      label: 'Turma',
      render: (t) => (
        <span style={{ color: 'hsl(var(--muted-foreground))' }}>
          {t.className ?? 'Sem turma'}
        </span>
      ),
    },
    {
      key: 'dueDate',
      label: 'Vencimento',
      sortable: true,
      render: (t) => formatDateBR(t.dueDate),
    },
    {
      key: 'amount',
      label: 'Valor',
      render: (t) => <span className="tabular-nums">{fmtBRL(t.amount)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (t) => <TuitionStatusBadge status={t.status} />,
    },
  ]

  if (financialBlocked) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div
          className="flex items-center justify-center rounded-full"
          style={{ width: 72, height: 72, background: 'hsl(var(--accent))' }}
        >
          <EyeOff size={32} className="text-muted-foreground" />
        </div>
        <div className="text-center max-w-sm">
          <p className="font-semibold text-lg" style={{ color: 'hsl(var(--foreground))' }}>
            Dados financeiros ocultos
          </p>
          <p className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
            A visualização financeira desta escola está desativada. Peça ao administrador da rede para liberá-la.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Mensalidades"
        subtitle={`${filtered.length} cobranças encontradas`}
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setBulkDialogOpen(true)}>
              <Layers className="h-4 w-4 mr-1" />
              Gerar em lote
            </Button>
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Nova mensalidade
            </Button>
          </div>
        }
      />

      {uploadProgress !== null && (
        <div className="space-y-1" aria-live="polite">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
          <p className="text-[11px] text-muted-foreground">Enviando arquivo... {uploadProgress}%</p>
        </div>
      )}

      <UpcomingTuitions />

      <div className="flex gap-3 flex-wrap items-end">
        <div className="w-full max-w-sm">
          <SearchInput
            value={search}
            onChange={(v) => { setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!v) next.delete('q'); else next.set('q', v); return next }) }}
            placeholder="Buscar aluno…"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1)
            setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!e.target.value || e.target.value === 'all') next.delete('status'); else next.set('status', e.target.value); return next })
          }}
          name="status"
          aria-label="Filtrar por status"
          className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-hidden cursor-pointer hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/30 sm:w-auto"
        >
          <option value="all">Todos</option>
          <option value="pending">Pendente</option>
          <option value="paid">Pago</option>
          <option value="overdue">Atrasado</option>
        </select>

        <select
          value={classFilter}
          onChange={(e) => {
            setPage(1)
            setClassFilter(e.target.value)
          }}
          aria-label="Filtrar por turma"
          className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-hidden cursor-pointer hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/30 sm:min-w-44 sm:w-auto"
        >
          <option value="all">Todas as turmas</option>
          {classOptions.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="text-xs text-muted-foreground" htmlFor="tuitions-date-from">De</label>
          <DateInput
            value={dateFrom}
            onValueChange={(value) => {
              setPage(1)
              setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!value) next.delete('dateFrom'); else next.set('dateFrom', value); return next })
            }}
            id="tuitions-date-from"
            className="h-9 w-[calc(50%-1.25rem)] min-w-32 text-xs sm:w-40"
            aria-label="Data inicial"
          />
          <label className="text-xs text-muted-foreground" htmlFor="tuitions-date-to">Até</label>
          <DateInput
            value={dateTo}
            onValueChange={(value) => {
              setPage(1)
              setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!value) next.delete('dateTo'); else next.set('dateTo', value); return next })
            }}
            id="tuitions-date-to"
            className="h-9 w-[calc(50%-1.25rem)] min-w-32 text-xs sm:w-40"
            aria-label="Data final"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(t) => t.id}
        actions={(t) => (
          <div className="flex items-center gap-1">
            {t.status !== 'paid' && (
              <Button size="sm" variant="outline" onClick={() => setConfirmPay(t)}>
                Registrar pagamento
              </Button>
            )}
            {t.status === 'paid' && (
              <Button size="sm" variant="outline" onClick={() => setConfirmReverse(t)}>
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Estornar
              </Button>
            )}
            {t.status !== 'paid' && (
              <Button
                size="icon"
                variant="ghost"
                title="Editar mensalidade"
                aria-label="Editar mensalidade"
                onClick={() => setEditTarget(t)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            <input
              ref={(el) => { fileInputRefs.current[`boleto-${t.id}`] = el }}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleBoletoUpload(t.id, file)
                e.target.value = ''
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              title="Anexar boleto (PDF, JPEG ou PNG; máximo 10 MB)"
              aria-label="Anexar boleto (PDF, JPEG ou PNG; máximo 10 MB)"
              disabled={uploadBoleto.isPending}
              onClick={() => fileInputRefs.current[`boleto-${t.id}`]?.click()}
            >
              <Upload className="h-4 w-4" />
              <span className="sr-only">{uploadBoleto.isPending ? 'Enviando boleto...' : 'Anexar boleto'}</span>
            </Button>
            {t.boletoUrl && (
              <Button size="sm" variant="ghost" title="Ver boleto" aria-label="Ver boleto" onClick={() => window.open(t.boletoUrl!, '_blank')}>
                <FileText className="h-4 w-4" />
              </Button>
            )}
            {t.receiptUrl && (
              <Button size="sm" variant="ghost" title="Ver comprovante" aria-label="Ver comprovante" onClick={() => window.open(t.receiptUrl!, '_blank')}>
                <Receipt className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
        emptyMessage="Nenhuma mensalidade encontrada"
        caption="Lista de mensalidades"
        loading={isLoading}
        pagination={{
          page,
          pageSize: PAGE_SIZE,
          total,
          onPageChange: setPage,
        }}
        sort={{
          column: sortColumn,
          direction: sortDirection,
          onSortChange: handleSortChange,
        }}
      />

      <TuitionCreateDialog open={dialogOpen} onOpenChange={setDialogOpen} />

      <TuitionBulkDialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen} />

      <TuitionEditDialog tuition={editTarget} onOpenChange={(v) => { if (!v) setEditTarget(null) }} />

      <Dialog open={!!confirmReverse} onOpenChange={(v) => { if (!v) { setConfirmReverse(null); setReverseReason('') } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Estornar pagamento</DialogTitle>
            <DialogDescription>
              A mensalidade de {confirmReverse ? fmtBRL(confirmReverse.amount) : ''} voltará para pendente ou vencida e a ação será registrada na auditoria.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor="reverse-reason" className="text-xs font-medium text-muted-foreground">
              Motivo do estorno (opcional)
            </label>
            <Input
              id="reverse-reason"
              placeholder="Ex: Pagamento lançado para o aluno incorreto"
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              maxLength={300}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmReverse(null); setReverseReason('') }}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmReverse && reverseApiMutation.mutate({ id: confirmReverse.id, reason: reverseReason.trim() || undefined })}
              disabled={reverseApiMutation.isPending}
            >
              {reverseApiMutation.isPending ? 'Estornando...' : 'Confirmar estorno'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmPay} onOpenChange={(v) => !v && setConfirmPay(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar pagamento</DialogTitle>
            <DialogDescription className="sr-only">Confirmar registro de pagamento de mensalidade</DialogDescription>
          </DialogHeader>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Registrar pagamento de{' '}
            <strong style={{ color: 'hsl(var(--primary))' }}>
              {confirmPay ? fmtBRL(confirmPay.amount) : ''}
            </strong>?{' '}
            Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmPay(null)}>Cancelar</Button>
            <Button onClick={() => confirmPay && handlePay(confirmPay)} disabled={payApiMutation.isPending}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
