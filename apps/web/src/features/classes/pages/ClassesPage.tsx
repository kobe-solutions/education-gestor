import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Eye, Plus, Pencil, Trash2 } from 'lucide-react'
import { useClasses, useDeleteClass } from '../hooks/useClasses'
import { useActiveAcademicYear } from '../hooks/useAcademicYears'
import { ClassDialog } from '../components/ClassDialog'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { Button } from '../../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import type { SchoolClass } from '@education-gestor/types'
import { formatShiftLabel } from '../../../lib/labels'

export function ClassesPage() {
  const navigate = useNavigate()
  const { data: classes, isLoading } = useClasses()
  const { data: activeYear } = useActiveAcademicYear()
  const [showHistory, setShowHistory] = useState(false)
  const visibleClasses = (classes ?? []).filter((item) => showHistory || !activeYear || item.academicYearId === activeYear.id)
  const deleteMutation = useDeleteClass()

  const deleteApiMutation = useApiMutation({
    mutationFn: (id: string) => deleteMutation.mutateAsync(id),
    successMessage: 'Turma removida',
    onSuccess: () => setDeleteTarget(null),
    onError: () => setDeleteTarget(null),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<SchoolClass | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  function handleEdit(sc: SchoolClass) {
    setEditing(sc)
    setDialogOpen(true)
  }

  function handleCreate() {
    setEditing(undefined)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Turmas</h1>
        <Button size="sm" onClick={handleCreate}>
          <Plus className="h-4 w-4" />
          Nova turma
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowHistory((value) => !value)}>
          {showHistory ? 'Ocultar anos anteriores' : 'Consultar anos anteriores'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {visibleClasses.length} turmas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Série</TableHead>
                  <TableHead>Turno</TableHead>
                  <TableHead>Período Letivo</TableHead>
                  <TableHead>Alunos</TableHead>
                  <TableHead className="w-56" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleClasses.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.serie?.name ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>{formatShiftLabel(c.shift)}</TableCell>
                  <TableCell>{c.academicYear?.name ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>{c.students.length}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(c)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-10 gap-2 whitespace-nowrap"
                          onClick={() => navigate(`/classes/${c.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                          Visualizar turma
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(c.id)}>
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

      <ClassDialog open={dialogOpen} onClose={() => setDialogOpen(false)} schoolClass={editing} />

      <ConfirmDialog
        open={!!deleteTarget}
        onConfirm={() => {
          deleteApiMutation.mutate(deleteTarget!)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
