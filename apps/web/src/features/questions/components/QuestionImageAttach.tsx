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

  async function pickFile(file: File | undefined) {
    if (!file || uploading) return
    setUploading(true)
    setError('')
    try {
      const { url } = await upload.mutateAsync(file)
      onChange([...urls, url])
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
        {urls.length < max && (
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
              variant="outline"
              size={compact ? 'sm' : 'default'}
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
              {compact ? 'Imagem' : 'Adicionar imagem'}
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{label}. JPEG, PNG ou WebP, até 10 MB.{urls.length > 0 && ` ${urls.length}/${max}.`}</p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}