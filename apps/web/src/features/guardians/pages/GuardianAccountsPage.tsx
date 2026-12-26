import { useEffect, useState } from 'react'
import { Eye, EyeOff, Pencil, Plus, Search, Trash2, UserRound, UsersRound, X } from 'lucide-react'
import { useStudents } from '../../students/hooks/useStudents'
import { PageHead } from '../../../components/PageHead'
import { SearchInput } from '../../../components/SearchInput'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { MaskedInput } from '../../../components/ui/masked-input'
import { Label } from '../../../components/ui/label'
import { Checkbox } from '../../../components/ui/checkbox'
import { Card, CardContent } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { toast } from '../../../lib/toast'
import {
  useCreateGuardianAccount,
  useDeleteGuardianAccount,
  useGuardianAccounts,
  useUpdateGuardianAccount,
  type GuardianAccount,
} from '../hooks/useGuardianAccounts'

const PAGE_SIZE = 10

export function GuardianAccountsPage() {
  const { data: accounts = [], isLoading, isError } = useGuardianAccounts()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<GuardianAccount | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [studentSearch, setStudentSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedNames, setSelectedNames] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<GuardianAccount | null>(null)
  const { data: studentResults, isLoading: searchingStudents } = useStudents({ page: 1, limit: 50, search: studentSearch })
  const createAccount = useCreateGuardianAccount()
  const updateAccount = useUpdateGuardianAccount(editingAccount?.id ?? '')
  const deleteAccount = useDeleteGuardianAccount()
  const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR')
  const filteredAccounts = normalizedSearch
    ? accounts.filter((account) => `${account.name} ${account.email}`.toLocaleLowerCase('pt-BR').includes(normalizedSearch))
    : accounts
  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE))
  const visibleAccounts = filteredAccounts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  useEffect(() => {
    setPage((currentPage) => Math.min(currentPage, totalPages))
  }, [totalPages])

  function openCreate() {
    setEditingAccount(null)
    setName('')
    setEmail('')
    setPhone('')
    setPassword('')
    setShowPassword(false)
    setStudentSearch('')
    setSelectedIds([])
    setSelectedNames({})
    setDialogOpen(true)
  }

  function openEdit(account: GuardianAccount) {
    setEditingAccount(account)
    setName(account.name)
    setEmail(account.email)
    setPhone(account.phone ?? '')
    setPassword('')
    setShowPassword(false)
    setStudentSearch('')
    setSelectedIds(account.students.map((student) => student.id))
    setSelectedNames(Object.fromEntries(account.students.map((student) => [student.id, student.name])))
    setDialogOpen(true)
  }

  function toggleStudent(id: string, studentName: string, checked: boolean) {
    if (checked) {
      setSelectedIds((current) => current.includes(id) ? current : [...current, id])
      setSelectedNames((current) => ({ ...current, [id]: studentName }))
      return
    }
    setSelectedIds((current) => current.filter((selectedId) => selectedId !== id))
    setSelectedNames((current) => Object.fromEntries(Object.entries(current).filter(([selectedId]) => selectedId !== id)))
  }

  function closeDialog() {
    setDialogOpen(false)
    setEditingAccount(null)
  }

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !email.trim() || phone.trim().length < 8 || selectedIds.length === 0 || (!editingAccount && password.length < 8)) return

    const onSuccess = () => {
      toast.success(editingAccount ? 'Vínculos do responsável atualizados.' : 'Conta do responsável criada.')
      closeDialog()
    }

    if (editingAccount) {
      updateAccount.mutate({ name: name.trim(), email: email.trim(), phone: phone.trim(), studentIds: selectedIds }, { onSuccess })
    } else {
      createAccount.mutate({ name: name.trim(), email: email.trim(), phone: phone.trim(), password, studentIds: selectedIds }, { onSuccess })
    }
  }

  function handleDelete() {
    if (!deleteTarget) return
    deleteAccount.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Conta do responsável excluída.')
        setDeleteTarget(null)
      },
    })
  }

  const saving = createAccount.isPending || updateAccount.isPending

  return (
    <div className="space-y-6">
      <PageHead
        title="Responsáveis"
        subtitle="Crie contas e vincule os estudantes sob responsabilidade de cada pessoa."
        backTo="/people"
        actions={<Button onClick={openCreate}><Plus size={16} /> Novo responsável</Button>}
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-44 rounded-xl" />)}</div>
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">Não foi possível carregar os responsáveis.</div>
      ) : accounts.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <UsersRound className="size-9 text-muted-foreground" />
          <p className="font-medium">Nenhuma conta de responsável nesta escola</p>
          <p className="max-w-md text-sm text-muted-foreground">Crie uma conta e pesquise os estudantes para vincular os filhos ou dependentes.</p>
          <Button variant="outline" onClick={openCreate}><Plus size={16} /> Cadastrar responsável</Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-4">
          <SearchInput
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Pesquisar responsável por nome ou e-mail..."
            className="w-full max-w-lg"
          />

          {filteredAccounts.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhum responsável corresponde à pesquisa.</CardContent></Card>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                {visibleAccounts.map((account) => (
                  <Card key={account.id}>
                    <CardContent className="space-y-4 p-5">
                      <div className="flex items-start gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound size={19} /></div>
                        <div className="min-w-0 flex-1"><h2 className="truncate font-semibold">{account.name}</h2><p className="truncate text-sm text-muted-foreground">{account.email}</p>{account.phone && <p className="truncate text-xs text-muted-foreground">{account.phone}</p>}</div>
                        <Button variant="ghost" size="icon" aria-label={`Editar vínculos de ${account.name}`} title="Editar responsável e estudantes" onClick={() => openEdit(account)}><Pencil size={16} /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir conta de ${account.name}`} title="Excluir conta do responsável" onClick={() => setDeleteTarget(account)}><Trash2 size={16} className="text-destructive" /></Button>
                      </div>
                      <div className="border-t pt-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estudantes vinculados</p>
                        <div className="flex flex-wrap gap-2">
                          {account.students.map((student) => <span key={student.id} className="rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium">{student.name}</span>)}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filteredAccounts.length} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>{editingAccount ? 'Editar responsável e vínculos' : 'Cadastrar responsável'}</DialogTitle></DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="guardian-name">Nome completo</Label><Input id="guardian-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></div>
              <div className="space-y-1.5"><Label htmlFor="guardian-email">E-mail de acesso</Label><Input id="guardian-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
              <div className="space-y-1.5"><Label htmlFor="guardian-phone">Telefone</Label><MaskedInput id="guardian-phone" mask="phone" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" minLength={8} placeholder="(00) 00000-0000" required /></div>
            </div>
            {!editingAccount && <div className="space-y-1.5"><Label htmlFor="guardian-password">Senha padrão</Label><div className="relative"><Input id="guardian-password" type={showPassword ? 'text' : 'password'} className="pr-10" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 size-8 -translate-y-1/2" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</Button></div><p className="mt-1 text-xs text-muted-foreground">Mínimo de 8 caracteres. O responsável poderá alterá-la após entrar.</p></div>}

            <div className="space-y-2">
              <Label htmlFor="guardian-student-search">Pesquisar estudante pelo nome</Label>
              <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input id="guardian-student-search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Digite o nome do aluno..." className="pl-9" /></div>
              <div className="max-h-52 overflow-y-auto rounded-lg border">
                {searchingStudents ? <p className="p-4 text-sm text-muted-foreground">Pesquisando estudantes...</p> : (studentResults?.data ?? []).length ? (studentResults?.data ?? []).map((student) => (
                  <label key={student.id} className="flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 last:border-0 hover:bg-muted/50">
                    <Checkbox checked={selectedIds.includes(student.id)} onCheckedChange={(checked) => toggleStudent(student.id, student.name, checked === true)} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{student.name}</span><span className="text-xs text-muted-foreground">Matrícula {student.enrollmentCode}</span></span>
                    <span className="text-xs text-muted-foreground">{student.enrollmentStatus === 'active' ? 'Ativo' : 'Inativo'}</span>
                  </label>
                )) : <p className="p-4 text-sm text-muted-foreground">Nenhum estudante encontrado.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedIds.map((id) => <span key={id} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">{selectedNames[id] ?? 'Estudante'}<button type="button" aria-label={`Remover ${selectedNames[id] ?? 'estudante'} do vínculo`} onClick={() => toggleStudent(id, selectedNames[id] ?? '', false)} className="rounded-full p-0.5 hover:bg-primary/10"><X size={13} /></button></span>)}
                {selectedIds.length === 0 && <span className="text-xs text-muted-foreground">Selecione ao menos um estudante.</span>}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
              <Button type="submit" disabled={saving || !name.trim() || !email.trim() || phone.trim().length < 8 || selectedIds.length === 0 || (!editingAccount && password.length < 8)}>{saving ? 'Salvando...' : editingAccount ? 'Salvar alterações' : 'Criar conta e vincular aluno'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Excluir conta do responsável?"
        description={`A conta de ${deleteTarget?.name ?? 'responsável'}, o e-mail de acesso e todos os vínculos com estudantes serão excluídos permanentemente.`}
        confirmLabel={deleteAccount.isPending ? 'Excluindo...' : 'Excluir conta'}
        cancelLabel="Manter conta"
      />
    </div>
  )
}
