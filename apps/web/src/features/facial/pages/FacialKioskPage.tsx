import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Camera, CircleStop, Play, ScanFace, ShieldAlert, TriangleAlert, UserCheck } from 'lucide-react'
import type { FacialRecognitionResult } from '@education-gestor/types'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { cn } from '../../../lib/utils'
import { useAuth } from '../../../contexts/AuthContext'
import { useCamera } from '../hooks/useCamera'
import { FacialRequestError, recognizeFacialFrames } from '../hooks/useFacial'

const KIOSK_TOKEN_STORAGE_KEY = 'iris:facial-kiosk-token'
const KIOSK_FRAME_COUNT = 5
const KIOSK_FRAME_INTERVAL_MS = 160
const CAMERA_WARMUP_MS = 300
const KIOSK_SUCCESS_COOLDOWN_MS = 6000
const KIOSK_PRESENCE_POLL_MS = 350

interface RecognitionEntry {
  result: FacialRecognitionResult
  at: Date
}

interface KioskAlert {
  message: string
  tone: 'warning' | 'error'
}

function recognitionRetryMessage(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('anti-fraude') || normalized.includes('anti_spoof')) {
    return 'Verificação de vivacidade falhou. Evite fotos ou telas diante da câmera e tente novamente.'
  }
  const specificReason = message.match(/\(([^)]+)\)$/)?.[1]
  if (specificReason) {
    const reason = specificReason.toLowerCase()
    if (reason.includes('não detectado')) {
      return 'Aproxime-se e centralize o rosto no contorno para registrar a presença.'
    }
    if (reason.includes('exatamente um rosto') || reason.includes('mais de um rosto')) {
      return 'Apenas uma pessoa por vez em frente à câmera.'
    }
    if (reason.includes('muito pequeno')) {
      return 'Aproxime-se um pouco mais da câmera.'
    }
    if (reason.includes('iluminação') || reason.includes('estouradas')) {
      return 'Ajuste a iluminação e evite luz forte atrás do rosto.'
    }
    if (reason.includes('borrada')) {
      return 'Fique imóvel por um instante durante a leitura.'
    }
    if (reason.includes('inclinação')) {
      return 'Mantenha a cabeça reta e nivelada.'
    }
    if (reason.includes('frente')) {
      return 'Olhe diretamente para a câmera.'
    }
    return `${specificReason}. Tente novamente com o rosto centralizado e iluminado.`
  }
  return message || 'Ajuste o enquadramento e tente novamente.'
}

const UNKNOWN_REASONS: Record<string, string> = {
  unknown_or_ambiguous: 'O rosto não foi reconhecido com segurança.',
  student_inactive: 'O aluno reconhecido não está com matrícula ativa.',
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function formatEntryTime(date: Date) {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function resultHeadline(result: FacialRecognitionResult): string {
  if (result.alreadyRecorded && result.attendanceApplied) return 'Presença já registrada hoje'
  if (result.alreadyRecorded) return 'Leitura já registrada hoje'
  if (result.attendanceApplied) return 'Presença registrada automaticamente'
  return 'Aluno reconhecido'
}

function resultDetail(result: FacialRecognitionResult): string {
  if (result.attendanceApplied) {
    return result.alreadyRecorded
      ? 'A chamada deste aluno já está marcada como presente.'
      : 'A chamada deste aluno foi atualizada automaticamente para presente.'
  }
  return 'Não foi possível atualizar a chamada. Verifique se o aluno está vinculado a uma turma.'
}

export function FacialKioskPage() {
  const { payload } = useAuth()
  const camera = useCamera()
  const {
    videoRef,
    active: cameraActive,
    error: cameraError,
    start: startCamera,
    stop: stopCamera,
    capture,
    hasPresence,
    markProbe,
  } = camera

  const [deviceToken, setDeviceToken] = useState(() => localStorage.getItem(KIOSK_TOKEN_STORAGE_KEY) ?? '')
  const [tokenInput, setTokenInput] = useState('')
  const [loopActive, setLoopActive] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [lastEntry, setLastEntry] = useState<RecognitionEntry | null>(null)
  const [history, setHistory] = useState<RecognitionEntry[]>([])
  const [alert, setAlert] = useState<KioskAlert | null>(null)
  const runningRef = useRef(false)
  const forceProbeRef = useRef(false)

  useEffect(() => () => {
    runningRef.current = false
    stopCamera()
  }, [stopCamera])

  async function runLoop(token: string) {
    await wait(CAMERA_WARMUP_MS)
    while (runningRef.current) {
      if (!forceProbeRef.current) {
        const present = await hasPresence()
        if (!runningRef.current) break
        if (!present) {
          setScanning(false)
          setAlert((current) => (current?.tone === 'warning' ? null : current))
          await wait(KIOSK_PRESENCE_POLL_MS)
          continue
        }
      }
      forceProbeRef.current = false
      try {
        markProbe()
        setScanning(true)
        const frames: Blob[] = []
        for (let index = 0; index < KIOSK_FRAME_COUNT; index += 1) {
          if (!runningRef.current) break
          const frame = await capture()
          if (!frame) {
            throw new FacialRequestError('Não foi possível capturar a imagem da câmera.', 0)
          }
          frames.push(frame)
          if (index < KIOSK_FRAME_COUNT - 1) await wait(KIOSK_FRAME_INTERVAL_MS)
        }
        if (!runningRef.current) break
        if (frames.length < KIOSK_FRAME_COUNT) continue
        const result = await recognizeFacialFrames(token, frames)
        if (!runningRef.current) break
        const entry = { result, at: new Date() }
        setLastEntry(entry)
        setHistory((previous) => [entry, ...previous].slice(0, 5))
        setAlert(null)
        setScanning(false)
        await wait(KIOSK_SUCCESS_COOLDOWN_MS)
      } catch (err) {
        if (!runningRef.current) break
        setScanning(false)
        const status = err instanceof FacialRequestError ? err.status : 0
        const message =
          err instanceof FacialRequestError
            ? err.message
            : 'Falha no reconhecimento facial. Tente novamente.'
        if (status === 422) {
          forceProbeRef.current = !message.toLowerCase().includes('não detectado')
          setAlert({ message: recognitionRetryMessage(message), tone: 'warning' })
          await wait(1200)
          continue
        }
        setAlert({ message, tone: 'error' })
        if (status === 401 || status === 403 || status === 503) {
          runningRef.current = false
          setLoopActive(false)
          stopCamera()
          break
        }
        await wait(2000)
      }
    }
    if (runningRef.current) {
      runningRef.current = false
      setLoopActive(false)
    }
    setScanning(false)
  }

  async function handleStart() {
    if (!deviceToken) return
    forceProbeRef.current = false
    setAlert(null)
    setLastEntry(null)
    setHistory([])
    const started = await startCamera()
    if (!started) return
    runningRef.current = true
    setLoopActive(true)
    void runLoop(deviceToken)
  }

  function handleStop() {
    runningRef.current = false
    forceProbeRef.current = false
    setLoopActive(false)
    setScanning(false)
    stopCamera()
  }

  function handleSaveToken() {
    const token = tokenInput.trim()
    if (!token) {
      setAlert({ message: 'Informe o token do dispositivo.', tone: 'error' })
      return
    }
    localStorage.setItem(KIOSK_TOKEN_STORAGE_KEY, token)
    setDeviceToken(token)
    setTokenInput('')
    setAlert(null)
  }

  function handleChangeToken() {
    if (loopActive) return
    localStorage.removeItem(KIOSK_TOKEN_STORAGE_KEY)
    setDeviceToken('')
    setLastEntry(null)
    setHistory([])
    setAlert(null)
  }

  const tokenPreview = deviceToken ? `${deviceToken.slice(0, 10)}...` : ''

  if (!deviceToken) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-muted/30 p-4 sm:p-6">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ScanFace className="h-4 w-4 text-primary" />
              Configurar quiosque facial
            </CardTitle>
            <CardDescription>
              Informe o token gerado em Reconhecimento facial → Dispositivos. O token fica armazenado
              apenas neste navegador e identifica este dispositivo perante o backend do Íris.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="kiosk-token">Token do dispositivo</Label>
              <Input
                id="kiosk-token"
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(event) => setTokenInput(event.target.value)}
                placeholder="fdev_..."
              />
            </div>
            {alert && (
              <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {alert.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleSaveToken} disabled={!tokenInput.trim()}>
                Salvar token
              </Button>
              {payload?.role === 'gestor' && (
                <Link to="/facial" className={buttonVariants({ variant: 'outline' })}>
                  Ir para configuração facial
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="relative isolate h-dvh min-h-[560px] w-full overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="absolute inset-0 z-0 h-full w-full scale-x-[-1] object-cover"
      />

      {!cameraActive && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 px-4 text-center">
          <Camera className="h-10 w-10 text-white/70" />
          <p className="max-w-md text-sm text-white/80">
            {cameraError ?? 'Câmera desligada. Inicie a leitura para começar o reconhecimento.'}
          </p>
          {!loopActive && (
            <Button size="lg" onClick={() => void handleStart()}>
              <Play className="h-4 w-4" />
              Iniciar leitura
            </Button>
          )}
        </div>
      )}

      {cameraActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div className={cn(
            'h-[56vh] w-[40vh] max-w-[72vw] rounded-[50%] border-2 border-dashed transition-colors shadow-[0_0_0_9999px_rgba(0,0,0,0.18)]',
            scanning ? 'border-emerald-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.18),0_0_24px_rgba(52,211,153,0.45)]' : 'border-white/75',
          )} />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-3 pb-12 pt-3 sm:px-5 sm:pt-4">
        <div className="pointer-events-auto mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-sm font-semibold sm:text-base">
              <ScanFace className="h-4 w-4 shrink-0" />
              Quiosque facial
            </h1>
            <p className="font-mono text-[11px] text-white/65">Dispositivo {tokenPreview}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {loopActive && (
              <Badge variant={scanning ? 'info' : 'success'} className="shrink-0">
                {scanning ? 'Lendo...' : 'Aguardando'}
              </Badge>
            )}
            {!loopActive && (
              <Button size="sm" variant="outline" className="border-white/30 bg-black/30 text-white hover:bg-white/15" onClick={handleChangeToken}>
                Trocar token
              </Button>
            )}
            {loopActive ? (
              <Button variant="destructive" size="sm" onClick={handleStop}>
                <CircleStop className="h-3.5 w-3.5" />
                Parar leitura
              </Button>
            ) : (
              <Button size="sm" onClick={() => void handleStart()}>
                <Play className="h-3.5 w-3.5" />
                Iniciar leitura
              </Button>
            )}
          </div>
        </div>
      </div>

      {alert && (
        <div
          role="alert"
          className={cn(
            'absolute left-1/2 top-16 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-start gap-2 rounded-xl border px-3 py-2 text-xs shadow-lg',
            alert.tone === 'error'
              ? 'border-destructive/50 bg-destructive/90 text-white'
              : 'border-amber-400/60 bg-amber-500/95 text-amber-950',
          )}
        >
          {alert.tone === 'error' ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{alert.message}</span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-3 pt-16 sm:px-6 sm:pb-5">
        <div className="pointer-events-auto mx-auto max-w-4xl space-y-2">
          <div
            aria-live="polite"
            className="rounded-2xl border border-white/15 bg-black/55 p-3.5 shadow-2xl backdrop-blur-md sm:p-4"
          >
            {!lastEntry ? (
              <div className="flex items-center gap-2 text-sm text-white/80">
                <Camera className="h-4 w-4 shrink-0" />
                <span>
                  {loopActive
                    ? 'Posicione o rosto dentro da marcação para registrar a presença.'
                    : 'Inicie a leitura para começar o reconhecimento facial.'}
                </span>
              </div>
            ) : lastEntry.result.result === 'recognized' && lastEntry.result.student ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <UserCheck className="h-6 w-6 shrink-0" />
                    <p className="text-xl font-bold sm:text-2xl">{lastEntry.result.student.name}</p>
                  </div>
                  <Badge variant={lastEntry.result.attendanceApplied ? 'success' : 'warning'}>
                    {resultHeadline(lastEntry.result)}
                  </Badge>
                  <span className="ml-auto text-xs tabular-nums text-white/65">
                    {formatEntryTime(lastEntry.at)}
                  </span>
                </div>
                <p className="text-xs text-white/80">{resultDetail(lastEntry.result)}</p>
                <p className="text-[11px] text-white/55">
                  Data local: {lastEntry.result.localDate ?? '—'}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="flex items-center gap-2 text-amber-300">
                    <ShieldAlert className="h-6 w-6 shrink-0" />
                    <p className="text-xl font-bold sm:text-2xl">Não reconhecido</p>
                  </div>
                  <span className="ml-auto text-xs tabular-nums text-white/65">
                    {formatEntryTime(lastEntry.at)}
                  </span>
                </div>
                <p className="text-xs text-white/80">
                  {UNKNOWN_REASONS[lastEntry.result.reasonCode] ?? 'O reconhecimento não foi confirmado.'}{' '}
                  Nenhuma presença foi gravada.
                </p>
                <p className="text-[11px] text-white/55">
                  Aproxime o rosto, melhore a iluminação e tente novamente.
                </p>
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {history.map((entry, index) => (
                <span
                  key={`${entry.at.getTime()}-${index}`}
                  className={cn(
                    'inline-flex max-w-[45vw] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-md sm:max-w-xs',
                    entry.result.result === 'recognized'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-100',
                  )}
                >
                  <span className="truncate">
                    {entry.result.result === 'recognized'
                      ? entry.result.student?.name ?? 'Reconhecido'
                      : 'Não reconhecido'}
                  </span>
                  <span className="shrink-0 tabular-nums opacity-75">
                    {formatEntryTime(entry.at)}
                  </span>
                </span>
              ))}
            </div>
          )}

          <p className="text-center text-[10px] text-white/55">
            As imagens são processadas apenas em memória e não são gravadas. A câmera exige HTTPS ou localhost.
          </p>
        </div>
      </div>
    </div>
  )
}
