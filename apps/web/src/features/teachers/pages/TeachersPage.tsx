import { useState, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Plus, Pencil, Trash2, AlertTriangle } from 'lucide-react'
import { extractErrorMessage } from '../../../lib/errors'
import { useTeachers, useDeleteTeacher, usePermanentDeleteTeacher } from '../hooks/useTeachers'
import { toast } from '../../../lib/toast'
import { useAuth } from '../../../contexts/AuthContext'
import { PageHead } from '../../../components/PageHead'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { SearchInput } from '../../../components/SearchInput'
import { EMPLOYMENT_STATUS_LABELS } from '../../../lib/labels'
import { DataTable, type Column } from '../../../components/DataTable'
import type { Teacher } from '@education-gestor/types'

const PAGE_SIZE = 15

const columnsBase: Column<Teacher>[] = [
  {
    key: 'name',
    label: 'Nome',
    sortable: true,
    render: (t) => (
      <span className="font-semibold" style={{ color: 'hsl(var(--primary))' }}>
        {t.name}
      </span>
    ),
  },
  {
    key: 'email',
    label: 'Email',
    className: 'hidden sm:table-cell',
    render: (t) => (
      <span style={{ color: 'hsl(var(--muted-foreground))' }}>{t.email}</span>
    ),
  },
  {
    key: 'position',
    label: 'Cargo',
    render: (t) => (
      <span style={{ color: 'hsl(var(--muted-foreground))' }}>{t.position ?? '—'}</span>
    ),
  },
  {
    key: 'subjects',
    label: 'Disciplinas',
    className: 'hidden md:table-cell',
    render: (t) =>
      t.subjects && t.subjects.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {t.subjects.slice(0, 3).map((s) => (
            <Badge key={s.id} variant="outline" className="text-[10px] font-normal">
              {s.name}
            </Badge>
          ))}
          {t.subjects.length > 3 && (
            <Badge variant="secondary" className="text-[10px]">
              +{t.subjects.length - 3}
            </Badge>
          )}
        </div>
      ) : (
        <span style={{ color: 'hsl(var(--muted-foreground))' }}>—</span>
      ),
  },
  {
    key: 'employmentStatus',
    label: 'Situação',
    render: (t) => (
      <Badge
        variant={t.employmentStatus === 'ativo' ? 'success' : 'secondary'}
        className="text-[10px]"
      >
        {EMPLOYMENT_STATUS_LABELS[t.employmentStatus] ?? t.employmentStatus}
      </Badge>
    ),
  },
]

export function TeachersPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [sortColumn, setSortColumn] = useState<string | null>('name')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>('asc')
  const { data, isLoading } = useTeachers({ page, limit: PAGE_SIZE })
  const teachers = data?.data
  const total = data?.total ?? 0
  const deleteMutation = useDeleteTeacher()
  const permanentDeleteMutation = usePermanentDeleteTeacher()
  const { payload } = useAuth()
  const isAdmin = payload?.role === 'admin'
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('q') ?? ''
  const statusFilter = searchParams.get('status') ?? 'all'
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<string | null>(null)

  const columns = useMemo<Column<Teacher>[]>(() =>
    columnsBase.map((col) => {
      if (col.key !== 'employmentStatus') return col
      return {
        ...col,
        filter: {
          options: [
            { value: 'ativo', label: 'Ativo' },
            { value: 'inativo', label: 'Inativo' },
            { value: 'licenca', label: 'Licença' },
          ],
          value: statusFilter === 'all' ? null : statusFilter,
          onFilterChange: (v) => {
            setPage(1)
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev)
              if (!v || v === 'all') next.delete('status')
              else next.set('status', v)
              return next
            })
          },
        },
      }
    }),
  [statusFilter, setSearchParams])

  const filtered = teachers?.filter((t) => {
    const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'all' || t.employmentStatus === statusFilter
    return matchesSearch && matchesStatus
  }) ?? []

  function handleSortChange(column: string, direction: 'asc' | 'desc' | null) {
    setSortColumn(direction ? column : null)
    setSortDirection(direction)
    setPage(1)
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Professores"
        subtitle={`${total} professor${total !== 1 ? 'es' : ''} cadastrado${total !== 1 ? 's' : ''}`}
        actions={
          <Button size="sm" onClick={() => navigate('/teachers/new')}>
            <Plus className="h-4 w-4 mr-1" />
            Novo professor
          </Button>
        }
      />

      <div className="w-full max-w-sm">
        <SearchInput
          value={search}
          onChange={(v) => { setSearchParams((prev) => { const next = new URLSearchParams(prev); if (!v) next.delete('q'); else next.set('q', v); return next }) }}
          placeholder="Buscar por nome..."
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(t) => t.id}
        onRowClick={(t) => navigate(`/teachers/${t.id}/edit`)}
        actions={(t) => (
          <div className="flex gap-1 justify-end">
            <Button
              variant="ghost"
              size="icon"
              title="Editar"
              aria-label="Editar"
              data-testid={`teacher-edit-${t.id}`}
              onClick={() => navigate(`/teachers/${t.id}/edit`)}
            >
              <Pencil size={14} className="text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="Excluir"
              aria-label="Excluir"
              data-testid={`teacher-delete-${t.id}`}
              onClick={() => setDeleteTarget(t.id)}
            >
              <Trash2 size={14} className="text-destructive" />
            </Button>
            {isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                title="Excluir permanentemente"
                aria-label="Excluir permanentemente"
                onClick={() => setPermanentDeleteTarget(t.id)}
              >
                <AlertTriangle size={14} className="text-destructive" />
              </Button>
            )}
          </div>
        )}
        emptyMessage={search ? `Nenhum professor encontrado para "${search}".` : 'Nenhum professor cadastrado.'}
        caption="Lista de professores"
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

      <ConfirmDialog
        open={!!deleteTarget}
        onConfirm={() => {
          deleteMutation.mutate(deleteTarget!, {
            onSuccess: () => {
              toast.success('Professor removido')
              setDeleteTarget(null)
            },
            onError: (err) => {
              const msg = extractErrorMessage(err)
              toast.error(msg)
              setDeleteTarget(null)
            },
          })
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!permanentDeleteTarget}
        onConfirm={() => {
          permanentDeleteMutation.mutate(permanentDeleteTarget!, {
            onSuccess: () => {
              toast.success('Professor excluído permanentemente')
              setPermanentDeleteTarget(null)
            },
            onError: (err) => {
              toast.error(extractErrorMessage(err))
              setPermanentDeleteTarget(null)
            },
          })
        }}
        onCancel={() => setPermanentDeleteTarget(null)}
        title="Excluir permanentemente"
        description="Esta ação irá remover o professor e todos os seus dados (disciplinas vinculadas, documentos) de forma irreversível. Esta ação não pode ser desfeita."
        confirmLabel="Excluir permanentemente"
      />
    </div>
  )
}
