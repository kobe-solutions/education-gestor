import { useState } from 'react'
import { Copy, Plus, RefreshCw, ScanFace, Trash2 } from 'lucide-react'
import type { FacialDevice } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Skeleton } from '../../../components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { toast } from '../../../lib/toast'
import {
  useCreateFacialDevice,
  useFacialDevices,
  useRevokeFacialDevice,
  useRotateFacialDeviceToken,
} from '../hooks/useFacial'

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR')
}

interface IssuedToken {
  deviceName: string
  token: string
}

export function FacialDevicesPanel() {
  const { data: devices, isLoading, isError } = useFacialDevices()
  const createDevice = useCreateFacialDevice()
  const rotateToken = useRotateFacialDeviceToken()
  const revokeDevice = useRevokeFacialDevice()

  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [issuedToken, setIssuedToken] = useState<IssuedToken | null>(null)
  const [rotateTarget, setRotateTarget] = useState<FacialDevice | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<FacialDevice | null>(null)

  function openCreateDialog() {
    setName('')
    setLocation('')
    setFormError(null)
    setCreateOpen(true)
  }

  function handleCreate() {
    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      setFormError('Informe um nome com pelo menos 2 caracteres.')
      return
    }
    setFormError(null)
    createDevice.mutate(
      { name: trimmedName, location: location.trim() || undefined },
      {
        onSuccess: (result) => {
          setCreateOpen(false)
          setIssuedToken({ deviceName: result.device.name, token: result.token })
        },
        onError: () => setFormError('Não foi possível criar o dispositivo. Tente novamente.'),
      },
    )
  }

  function handleRotate() {
    if (!rotateTarget) return
    const target = rotateTarget
    rotateToken.mutate(target.id, {
      onSuccess: (result) => {
        setRotateTarget(null)
        setIssuedToken({ deviceName: target.name, token: result.token })
      },
    })
  }

  function handleRevoke() {
    if (!revokeTarget) return
    const target = revokeTarget
    revokeDevice.mutate(target.id, {
      onSuccess: () => setRevokeTarget(null),
    })
  }

  async function copyToken() {
    if (!issuedToken) return
    try {
      await navigator.clipboard.writeText(issuedToken.token)
      toast.success('Token copiado para a área de transferência.')
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione o token e copie manualmente.')
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ScanFace className="h-4 w-4 text-primary" />
              Dispositivos do quiosque
            </CardTitle>
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="h-3.5 w-3.5" />
              Novo dispositivo
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Cada quiosque usa um token próprio, revogável e restrito à escola. O token é exibido uma única
            vez e armazenado apenas como hash.
          </p>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isError ? (
            <p className="text-sm text-muted-foreground">Não foi possível carregar os dispositivos.</p>
          ) : !devices || devices.length === 0 ? (
            <EmptyState
              icon={ScanFace}
              title="Nenhum dispositivo cadastrado"
              description="Crie um dispositivo para gerar o token que será usado no quiosque de reconhecimento."
              action={
                <Button size="sm" variant="outline" onClick={openCreateDialog}>
                  <Plus className="h-3.5 w-3.5" />
                  Criar dispositivo
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dispositivo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Último uso</TableHead>
                    <TableHead>Criado em</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {devices.map((device) => (
                    <TableRow key={device.id}>
                      <TableCell>
                        <p className="text-sm font-medium">{device.name}</p>
                        {device.location && (
                          <p className="text-xs text-muted-foreground">{device.location}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={device.status === 'active' ? 'success' : 'danger'}>
                          {device.status === 'active' ? 'Ativo' : 'Revogado'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(device.lastSeenAt)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(device.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Rotacionar token"
                            aria-label={`Rotacionar token de ${device.name}`}
                            disabled={device.status !== 'active' || rotateToken.isPending}
                            onClick={() => setRotateTarget(device)}
                          >
                            <RefreshCw />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Revogar dispositivo"
                            aria-label={`Revogar dispositivo ${device.name}`}
                            disabled={device.status === 'revoked' || revokeDevice.isPending}
                            onClick={() => setRevokeTarget(device)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo dispositivo facial</DialogTitle>
            <DialogDescription>
              Dê um nome que identifique onde o quiosque será usado. O token será mostrado após a criação.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="facial-device-name">Nome *</Label>
              <Input
                id="facial-device-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex.: Portaria principal"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="facial-device-location">Local (opcional)</Label>
              <Input
                id="facial-device-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Ex.: Entrada dos alunos"
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs text-destructive">
                {formError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={createDevice.isPending} onClick={handleCreate}>
              {createDevice.isPending ? 'Criando...' : 'Criar e gerar token'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!issuedToken} onOpenChange={(open) => { if (!open) setIssuedToken(null) }}>
        <DialogContent className="sm:max-w-lg" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Token do dispositivo {issuedToken?.deviceName}</DialogTitle>
            <DialogDescription>
              Copie o token agora e cadastre-o no quiosque. Ele não será exibido novamente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <code className="block break-all rounded-md border bg-muted px-3 py-2 font-mono text-xs">
              {issuedToken?.token}
            </code>
            <p className="text-xs text-muted-foreground">
              Abra o quiosque no dispositivo autorizado e informe este token. Ele identifica apenas o
              dispositivo desta escola; a credencial do motor facial nunca é enviada ao navegador.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIssuedToken(null)}>
              Fechar
            </Button>
            <Button type="button" onClick={() => void copyToken()}>
              <Copy className="h-3.5 w-3.5" />
              Copiar token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!rotateTarget}
        onConfirm={handleRotate}
        onCancel={() => setRotateTarget(null)}
        title="Rotacionar token do dispositivo?"
        description={`O token atual de "${rotateTarget?.name ?? ''}" deixará de funcionar imediatamente. Será gerado um novo token para cadastrar no quiosque.`}
        confirmLabel="Rotacionar token"
      />

      <ConfirmDialog
        open={!!revokeTarget}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
        title="Revogar dispositivo facial?"
        description={`O dispositivo "${revokeTarget?.name ?? ''}" não poderá mais enviar reconhecimentos. Esta ação não remove os modelos faciais dos alunos.`}
        confirmLabel="Revogar dispositivo"
      />
    </>
  )
}
