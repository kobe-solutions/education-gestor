import { useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { useUploadQuestionImage } from '../hooks/useQuestions'

const ACCEPT = 'image/jpeg,image/png,image/webp'

interface QuestionImageAttachProps {
  id: string
  label: string
  urls: string[]
  max?: number
  onChange: (urls: string[]) => void
  compact?: boolean
}

export function QuestionImageAttach({ id, label, urls, max = 8, onChange, compact }: QuestionImageAttachProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useUploadQuestionImage()
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  const canReplace = compact && max === 1 && urls.length === 1
  const canAdd = urls.length < max

  async function pickFile(file: File | undefined) {
    if (!file || uploading) return
    setUploading(true)
    setError('')
    try {
      const { url } = await upload.mutateAsync(file)
      onChange(canReplace ? [url] : [...urls, url])
    } catch {
      setError('Não foi possível enviar a imagem. Verifique a conexão ou tente outro arquivo.')
      upload.reset()
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex flex-wrap items-center gap-2">
        {urls.map((url) => (
          <div key={url} className="relative">
            <img src={url} alt="" className="h-16 w-16 rounded-md border object-cover" />
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              className="absolute -right-1 -top-1 size-6 rounded-full shadow"
              aria-label="Remover imagem"
              onClick={() => onChange(urls.filter((item) => item !== url))}
            >
              <X className="size-3" />
            </Button>
          </div>
        ))}
        {(canAdd || canReplace) && (
          <>
            <input
              ref={inputRef}
              id={id}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              onChange={(event) => {
                void pickFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <Button
              type="button"
              variant={compact ? 'link' : 'outline'}
              size={compact ? 'xs' : 'default'}
              className={compact ? 'h-auto p-0 text-xs font-normal text-muted-foreground hover:text-foreground' : undefined}
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading
                ? <Loader2 className={`animate-spin${compact ? ' size-3.5' : ''}`} />
                : <ImagePlus className={compact ? 'size-3.5' : undefined} />}
              {uploading
                ? 'Enviando imagem…'
                : compact
                  ? (canReplace ? 'Trocar imagem da alternativa' : 'Adicionar imagem à alternativa (opcional)')
                  : 'Adicionar imagem'}
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {compact
          ? (label ? `${label}. ` : '') + 'JPEG, PNG ou WebP, até 10 MB.'
          : `${label}. JPEG, PNG ou WebP, até 10 MB.${urls.length > 0 ? ` ${urls.length}/${max}.` : ''}`}
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}