import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MonitorSmartphone, ScanFace, Settings2, UserPlus } from 'lucide-react'
import { PageHead } from '../../../components/PageHead'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Skeleton } from '../../../components/ui/skeleton'
import { Switch } from '../../../components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs'
import { useFacialSettings, useUpdateFacialSettings } from '../hooks/useFacial'
import { FacialDevicesPanel } from '../components/FacialDevicesPanel'
import { FacialEnrollmentPanel } from '../components/FacialEnrollmentPanel'

const TIMEZONES = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Belem',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Cuiaba',
  'America/Campo_Grande',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
  'America/Araguaina',
  'America/Maceio',
]

export function FacialSettingsPage() {
  const { data: settings, isLoading, isError } = useFacialSettings()
  const updateSettings = useUpdateFacialSettings()

  const [enabled, setEnabled] = useState(false)
  const [timezone, setTimezone] = useState('America/Sao_Paulo')

  useEffect(() => {
    if (!settings) return
    setEnabled(settings.facialRecognitionEnabled)
    setTimezone(settings.timezone)
  }, [settings])

  function handleSave() {
    updateSettings.mutate({
      facialRecognitionEnabled: enabled,
      timezone: timezone.trim(),
    })
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      <PageHead
        title="Reconhecimento facial"
        subtitle="Configure o uso de biometria facial para frequência escolar, dispositivos e check-ins."
        actions={
          <Link to="/facial/kiosk" target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <ScanFace className="h-4 w-4 mr-1" />
            Abrir quiosque
          </Link>
        }
      />

      <Tabs defaultValue="settings" className="space-y-4">
        <TabsList className="!h-auto !w-full !justify-start overflow-x-auto rounded-xl bg-muted p-1 sm:!w-fit">
          <TabsTrigger value="settings" className="whitespace-nowrap">
            <Settings2 className="h-4 w-4" />
            Configuração
          </TabsTrigger>
          <TabsTrigger value="enrollment" className="whitespace-nowrap">
            <UserPlus className="h-4 w-4" />
            Cadastro facial
          </TabsTrigger>
          <TabsTrigger value="devices" className="whitespace-nowrap">
            <MonitorSmartphone className="h-4 w-4" />
            Dispositivos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="mt-0">
          {isLoading ? (
            <Card>
              <CardContent className="space-y-3 py-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ) : isError || !settings ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Não foi possível carregar a configuração facial.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ScanFace className="h-4 w-4 text-primary" />
                  Configuração da escola
                </CardTitle>
                <CardDescription>
                  O reconhecimento facial é opcional. Quando um aluno é reconhecido no quiosque, a
                  presença dele é registrada automaticamente e substitui a chamada anterior naquela data.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {!settings.engineConfigured && (
                  <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    O motor facial não está configurado no servidor (variáveis FACIAL_ENGINE_URL e
                    FACIAL_ENGINE_API_KEY). O cadastro e o reconhecimento ficarão indisponíveis até a
                    configuração no backend.
                  </p>
                )}

                <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
                  <div>
                    <Label htmlFor="facial-enabled" className="text-sm font-semibold">
                      Habilitar reconhecimento facial na escola
                    </Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Desativado por padrão. Ao desativar, o quiosque e o cadastro facial são bloqueados
                      imediatamente.
                    </p>
                  </div>
                  <Switch
                    id="facial-enabled"
                    checked={enabled}
                    onCheckedChange={setEnabled}
                    aria-label="Habilitar reconhecimento facial"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="facial-timezone">Fuso horário da escola</Label>
                    <Input
                      id="facial-timezone"
                      list="facial-timezone-options"
                      value={timezone}
                      onChange={(event) => setTimezone(event.target.value)}
                      placeholder="America/Sao_Paulo"
                    />
                    <datalist id="facial-timezone-options">
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz} />
                      ))}
                    </datalist>
                    <p className="text-[11px] text-muted-foreground">
                      Usado para definir a data local do check-in facial.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button onClick={handleSave} disabled={updateSettings.isPending}>
                    {updateSettings.isPending ? 'Salvando...' : 'Salvar configuração'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="enrollment" className="mt-0">
          <FacialEnrollmentPanel />
        </TabsContent>

        <TabsContent value="devices" className="mt-0">
          <FacialDevicesPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
