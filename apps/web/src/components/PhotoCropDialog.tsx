import { useEffect, useRef, useState } from 'react'
import { ZoomIn, Move } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'
import { Button } from './ui/button'
import { Label } from './ui/label'

interface PhotoCropDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageSrc: string | null
  fileName?: string
  onCrop: (file: File) => void
  busy?: boolean
}

const OUTPUT_SIZE = 512

export function PhotoCropDialog({
  open,
  onOpenChange,
  imageSrc,
  fileName = 'photo.jpg',
  onCrop,
  busy = false,
}: PhotoCropDialogProps) {
  const previewRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!open) return
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    setReady(false)
    if (!imageSrc) return

    const img = new Image()
    img.onload = () => {
      imageRef.current = img
      setReady(true)
    }
    img.src = imageSrc
    return () => {
      img.onload = null
    }
  }, [open, imageSrc])

  useEffect(() => {
    if (!ready) return
    draw(previewRef.current, 288)
  })

  function draw(canvas: HTMLCanvasElement | null, size: number) {
    const img = imageRef.current
    if (!canvas || !img) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = size
    canvas.height = size
    ctx.clearRect(0, 0, size, size)

    const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight)
    const scale = baseScale * zoom
    const drawW = img.naturalWidth * scale
    const drawH = img.naturalHeight * scale
    const maxShiftX = Math.max(0, (drawW - size) / 2)
    const maxShiftY = Math.max(0, (drawH - size) / 2)
    const x = (size - drawW) / 2 + offsetX * maxShiftX
    const y = (size - drawH) / 2 + offsetY * maxShiftY

    ctx.drawImage(img, x, y, drawW, drawH)
  }

  function handleConfirm() {
    const img = imageRef.current
    if (!img) return
    const canvas = document.createElement('canvas')
    draw(canvas, OUTPUT_SIZE)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const baseName = fileName.replace(/\.[^.]+$/, '') || 'photo'
        const cropped = new File([blob], `${baseName}-crop.jpg`, { type: 'image/jpeg' })
        onCrop(cropped)
      },
      'image/jpeg',
      0.92,
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enquadrar foto</DialogTitle>
          <DialogDescription>
            Ajuste o zoom e a posição para enquadrar o rosto no círculo do perfil.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="mx-auto flex items-center justify-center">
            <div className="relative h-56 w-56 max-w-full overflow-hidden rounded-full border bg-muted sm:h-72 sm:w-72">
              <canvas ref={previewRef} className="h-full w-full" aria-label="Pré-visualização da foto" />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                  Carregando imagem...
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="crop-zoom" className="flex items-center gap-1.5 text-xs">
                <ZoomIn className="h-3.5 w-3.5" /> Zoom
              </Label>
              <input
                id="crop-zoom"
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-primary"
                disabled={!ready}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="crop-x" className="flex items-center gap-1.5 text-xs">
                <Move className="h-3.5 w-3.5" /> Horizontal
              </Label>
              <input
                id="crop-x"
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="w-full accent-primary"
                disabled={!ready}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="crop-y" className="flex items-center gap-1.5 text-xs">
                <Move className="h-3.5 w-3.5 rotate-90" /> Vertical
              </Label>
              <input
                id="crop-y"
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="w-full accent-primary"
                disabled={!ready}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!ready || busy}>
            {busy ? 'Enviando...' : 'Aplicar e enviar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
