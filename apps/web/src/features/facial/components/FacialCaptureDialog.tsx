import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Maximize2,
  Minimize2,
  RefreshCw,
  Upload,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../lib/utils'
import { extractErrorMessage } from '../../../lib/errors'
import { toast } from '../../../lib/toast'
import { useCamera } from '../hooks/useCamera'
import { useCaptureFacialFrame } from '../hooks/useFacial'

interface FacialCaptureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  studentId: string
  studentName: string
  onCompleted?: () => void
}

const REQUIRED_FRAMES = 5
const MAX_FILE_BYTES = 8 * 1024 * 1024

const CAPTURE_STEPS = [
  {
    title: 'Olhe de frente',
    detail: 'Mantenha o rosto centralizado, com expressão neutra.',
    arrow: null,
  },
  {
    title: 'Vire levemente para a esquerda',
    detail: 'Gire só um pouco o rosto seguindo a seta.',
    arrow: 'left',
  },
  {
    title: 'Vire levemente para a direita',
    detail: 'Gire só um pouco o rosto seguindo a seta.',
    arrow: 'right',
  },
  {
    title: 'Olhe de frente com leve sorriso',
    detail: 'Mantenha a cabeça reta e dentro do contorno.',
    arrow: null,
  },
  {
    title: 'Frente com variação de luz',
    detail: 'Se usar óculos, capture com ou sem eles para melhorar a precisão.',
    arrow: null,
  },
] as const

export function FacialCaptureDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
  onCompleted,
}: FacialCaptureDialogProps) {
  const camera = useCamera()
  const captureMutation = useCaptureFacialFrame(studentId)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [frames, setFrames] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const requirements = 'Posicione o rosto centralizado, com boa iluminação, sem boné, máscara ou óculos escuros.'
  const activeStep = Math.min(frames.length, REQUIRED_FRAMES - 1)
  const currentStep = CAPTURE_STEPS[activeStep]
  const captureComplete = frames.length >= REQUIRED_FRAMES

  useEffect(() => {
    if (!open) return
    setFrames([])
    setError(null)
    setProgress(null)
    void camera.start()
    return () => {
      camera.stop()
    }
  }, [open, camera.start, camera.stop])

  useEffect(() => {
    const urls = frames.map((frame) => URL.createObjectURL(frame))
    setPreviews(urls)
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [frames])

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === stageRef.current)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    if (open) return
    if (document.fullscreenElement === stageRef.current) {
      void document.exitFullscreen().catch(() => undefined)
    }
    setIsFullscreen(false)
  }, [open])

  function handleOpenChange(next: boolean) {
    if (busy && !next) return
    onOpenChange(next)
  }

  async function toggleFullscreen() {
    const stage = stageRef.current
    if (!stage) return
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen()
      } else if (stage.requestFullscreen) {
        await stage.requestFullscreen()
      }
    } catch {
      setIsFullscreen(false)
    }
  }

  async function handleCapture() {
    if (frames.length >= REQUIRED_FRAMES || busy) return
    setError(null)
    const blob = await camera.capture()
    if (!blob) {
      setError('Não foi possível capturar a imagem. Verifique se a câmera está ativa e tente novamente.')
      return
    }
    const file = new File([blob], `captura-${frames.length + 1}.jpg`, { type: 'image/jpeg' })
    setFrames((current) => [...current, file].slice(0, REQUIRED_FRAMES))
  }

  function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (selected.length === 0) return
    if (selected.length !== REQUIRED_FRAMES) {
      setError('Selecione exatamente 5 fotos JPEG ou PNG.')
      return
    }
    const invalid = selected.find(
      (file) =>
        (file.type !== 'image/jpeg' && file.type !== 'image/png') || file.size > MAX_FILE_BYTES,
    )
    if (invalid) {
      setError('Use somente imagens JPEG ou PNG de até 8 MiB cada.')
      return
    }
    setError(null)
    setFrames(selected)
  }

  async function handleSubmit() {
    if (frames.length !== REQUIRED_FRAMES) {
      setError('Capture as 5 fotos antes de concluir o cadastro.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      for (let index = 0; index < frames.length; index += 1) {
        setProgress(`Enviando foto ${index + 1} de ${REQUIRED_FRAMES}...`)
        await captureMutation.mutateAsync({
          file: frames[index],
          begin: index === 0,
          finalize: index === frames.length - 1,
        })
      }
      toast.success('Cadastro facial concluído com sucesso.')
      onCompleted?.()
      onOpenChange(false)
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível concluir o cadastro facial. Refaça a captura e tente novamente.',
        ),
      )
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={cn(isFullscreen ? 'sm:max-w-xl' : 'sm:max-w-xl')}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            Captura facial — {studentName}
          </DialogTitle>
          <DialogDescription className="sr-only">{requirements}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div
            ref={stageRef}
            data-testid="facial-capture-stage"
            className={cn(
              'relative overflow-hidden bg-black',
              isFullscreen
                ? 'flex h-screen w-screen flex-col items-center justify-center rounded-none'
                : 'aspect-video w-full rounded-lg border',
            )}
          >
            <video
              ref={camera.videoRef}
              autoPlay
              muted
              playsInline
              className={cn(
                'scale-x-[-1]',
                isFullscreen ? 'h-full w-full object-contain' : 'h-full w-full object-cover',
              )}
            />
            {camera.active && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className={cn(
                  'h-[78%] w-[44%] rounded-[50%] border-2 border-dashed transition-colors',
                  captureComplete ? 'border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.45)]' : 'border-white/70',
                )} />
              </div>
            )}
            {!camera.active && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted/90 px-4 text-center">
                <Camera className="h-8 w-8 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  {camera.error ?? 'Abrindo câmera...'}
                </p>
                <Button type="button" size="sm" variant="outline" onClick={() => void camera.start()}>
                  <RefreshCw className="h-3.5 w-3.5 mr-1" />
                  Tentar abrir câmera
                </Button>
              </div>
            )}

            {camera.active && !captureComplete && (
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-500/25 text-emerald-100 shadow-lg backdrop-blur-sm',
                  currentStep.arrow === 'left' ? 'left-3' : currentStep.arrow === 'right' ? 'right-3' : 'hidden',
                )}
              >
                {currentStep.arrow === 'left' ? <ArrowLeft className="h-6 w-6" /> : <ArrowRight className="h-6 w-6" />}
              </div>
            )}

            {camera.active && !captureComplete && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-lg bg-black/70 px-3 py-2 text-white backdrop-blur-sm"
              >
                <div className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full',
                  currentStep.arrow ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/15',
                )}>
                  {!currentStep.arrow && <Camera className="h-4 w-4" aria-hidden="true" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">{currentStep.title}</p>
                  <p className="text-[11px] text-white/80 leading-tight">{currentStep.detail}</p>
                </div>
              </div>
            )}

            {camera.active && captureComplete && (
              <div
                role="status"
                className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-lg bg-emerald-600/90 px-3 py-2 text-white"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">Todas as 5 fotos foram capturadas. Revise e conclua.</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Abrir câmera em tela cheia'}
              title={isFullscreen ? 'Sair da tela cheia (Esc)' : 'Câmera em tela cheia'}
              className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-lg bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {isFullscreen && (
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-6 pt-10 text-white">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 rounded-full px-8"
                  disabled={busy || !camera.active || captureComplete}
                  onClick={() => void handleCapture()}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  {captureComplete
                    ? 'Fotos concluídas'
                    : `Capturar foto ${frames.length + 1} de ${REQUIRED_FRAMES}`}
                </Button>
                <p className="text-[11px] text-white/75">
                  Pressione Esc para sair da tela cheia · câmera espelhada
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5" aria-label="Etapas da captura facial">
            {CAPTURE_STEPS.map((step, index) => {
              const done = index < frames.length
              const current = index === activeStep && !captureComplete
              return (
                <div
                  key={step.title}
                  className={cn(
                    'rounded-md border px-1.5 py-1.5 text-center transition-colors',
                    current
                      ? 'border-primary bg-primary/5 text-foreground'
                      : done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-border bg-muted/20 text-muted-foreground',
                  )}
                >
                  <span className="mx-auto mb-1 flex size-5 items-center justify-center rounded-full border text-[10px] font-semibold">
                    {done ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="block text-[10px] leading-tight">{step.title}</span>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Fotos capturadas: <strong>{frames.length}</strong> de {REQUIRED_FRAMES} · câmera espelhada
            </p>
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                multiple
                className="hidden"
                onChange={handleFileSelection}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5 mr-1" />
                Selecionar 5 fotos
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy || !camera.active || captureComplete}
                onClick={() => void handleCapture()}
              >
                <Camera className="h-3.5 w-3.5 mr-1" />
                {captureComplete
                  ? 'Fotos concluídas'
                  : `Capturar foto ${Math.min(frames.length + 1, REQUIRED_FRAMES)} de ${REQUIRED_FRAMES}`}
              </Button>
            </div>
          </div>

          {frames.length > 0 && (
            <div className="grid grid-cols-5 gap-2">
              {frames.map((frame, index) => (
                <div key={`${frame.name}-${index}`} className="space-y-1">
                  <div className="aspect-square overflow-hidden rounded-md border bg-muted">
                    {previews[index] && (
                      <img
                        src={previews[index]}
                        alt={`Foto ${index + 1} da captura facial`}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-center text-[11px] text-muted-foreground">Foto {index + 1}</p>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            As imagens são enviadas apenas para o backend do Íris, processadas em memória pelo motor
            facial e não são gravadas nem registradas em log.
          </p>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          {progress && <p className="text-xs text-muted-foreground">{progress}</p>}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          {frames.length > 0 && !busy && (
            <Button type="button" variant="ghost" onClick={() => { setFrames([]); setError(null) }}>
              Recomeçar
            </Button>
          )}
          <Button
            type="button"
            disabled={busy || frames.length !== REQUIRED_FRAMES}
            onClick={() => void handleSubmit()}
          >
            {busy ? (progress ?? 'Enviando...') : 'Concluir cadastro facial'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
