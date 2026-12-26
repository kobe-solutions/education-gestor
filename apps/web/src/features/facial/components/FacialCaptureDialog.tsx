import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, RefreshCw, Upload } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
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
  const [frames, setFrames] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const requirements = 'Posicione o rosto centralizado, com boa iluminação, sem boné, máscara ou óculos escuros.'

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

  function handleOpenChange(next: boolean) {
    if (busy && !next) return
    onOpenChange(next)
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            Captura facial — {studentName}
          </DialogTitle>
          <DialogDescription>{requirements}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border bg-black">
            <video
              ref={camera.videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full scale-x-[-1] object-cover"
            />
            {camera.active && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="h-[78%] w-[44%] rounded-[50%] border-2 border-dashed border-white/70" />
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
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Fotos capturadas: <strong>{frames.length}</strong> de {REQUIRED_FRAMES}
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
                disabled={busy || !camera.active || frames.length >= REQUIRED_FRAMES}
                onClick={() => void handleCapture()}
              >
                <Camera className="h-3.5 w-3.5 mr-1" />
                Capturar foto {Math.min(frames.length + 1, REQUIRED_FRAMES)} de {REQUIRED_FRAMES}
              </Button>
            </div>
          </div>

          {frames.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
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
