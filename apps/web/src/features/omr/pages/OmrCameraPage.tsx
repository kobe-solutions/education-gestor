import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  AlertTriangle,
  CalendarDays,
  Camera,
  CameraOff,
  ClipboardList,
  Download,
  FileText,
  GraduationCap,
  Pencil,
  Printer,
  RefreshCw,
  ScanLine,
  Upload,
  X,
} from 'lucide-react'
import type { OmrAnswer, OmrReadResult } from '@education-gestor/types'
import { PageHead } from '../../../components/PageHead'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { Skeleton } from '../../../components/ui/skeleton'
import { cn } from '../../../lib/utils'
import { OmrSetupDialog, type OmrReadingContext } from '../components/OmrSetupDialog'
import { useOmrCamera } from '../hooks/useOmrCamera'
import {
  getOmrErrorMessage,
  useOmrPreflight,
  useOmrRead,
  useOmrTemplate,
  type OmrTemplateFormat,
  type OmrTemplatePrintSize,
} from '../hooks/useOmr'

const MAX_FILE_BYTES = 20 * 1024 * 1024
const SHARP_LAPLACIAN_MIN = 30

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const STATE_META: Record<string, { label: string; variant: 'success' | 'outline' | 'warning' | 'danger' | 'info' }> = {
  marcada: { label: 'Marcada', variant: 'success' },
  branco: { label: 'Em branco', variant: 'outline' },
  multipla: { label: 'Múltiplas marcas', variant: 'warning' },
  duvidosa: { label: 'Duvidosa', variant: 'warning' },
}

const REVIEW_REASON_LABELS: Record<string, string> = {
  attendance_unreadable: 'O número do aluno não foi reconhecido por completo.',
  ambiguous_mark: 'Há marcações múltiplas ou duvidosas na folha.',
  thresholds_not_calibrated: 'A leitura automática ainda está em calibração e não é definitiva.',
  qr_unreadable: 'O QR da folha não foi lido.',
  qr_layout_mismatch: 'O QR indica um modelo de folha diferente do selecionado.',
}

const GRADE_MESSAGES: Record<string, string> = {
  missing_answer_key: 'Informe o gabarito acima para calcular e registrar a nota automaticamente.',
  layout_mismatch: 'O QR da folha indica um modelo diferente do selecionado. A nota não foi registrada.',
  error: 'Não foi possível registrar a nota automaticamente. Lance a nota manualmente em Notas.',
}

function stateMeta(state: string) {
  return STATE_META[state] ?? { label: state, variant: 'outline' as const }
}

function formatNumber(value: number | null) {
  if (value === null) return '—'
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

function formatGrade(value: number | null) {
  if (value === null) return '—'
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function qrLabel(state: string) {
  if (state === 'read') return 'QR lido'
  if (state === 'unreadable') return 'QR ilegível'
  if (state === 'invalid') return 'QR inválido'
  if (state === 'missing') return 'QR ausente'
  return `QR: ${state}`
}

function qrLayoutId(result: OmrReadResult): string | null {
  const payload = result.qr.payload
  if (!payload) return null
  const layout = payload.layout_id
  return typeof layout === 'string' ? layout : null
}

function AnswerCard({ answer }: { answer: OmrAnswer }) {
  const meta = stateMeta(answer.state)
  const candidates = answer.candidates.length > 0 ? answer.candidates.join(', ') : null
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Questão {answer.question}</span>
        <Badge variant={meta.variant}>{meta.label}</Badge>
      </div>
      <p className="mt-2 text-lg font-bold leading-none">
        {answer.choice ?? <span className="text-sm font-medium text-muted-foreground">Sem marcação</span>}
      </p>
      {answer.state !== 'marcada' && candidates && (
        <p className="mt-1 text-[11px] text-muted-foreground">Candidatas: {candidates}</p>
      )}
    </div>
  )
}

function ResultContent({ result, onReset, pending }: {
  result: OmrReadResult | null
  onReset: () => void
  pending: boolean
}) {
  if (pending) {
    return (
      <div className="space-y-3" aria-label="Lendo folha">
        <Skeleton className="h-6 w-40" />
        <div className="grid gap-2 sm:grid-cols-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    )
  }

  if (!result) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        As respostas reconhecidas aparecerão aqui depois que você capturar ou enviar uma imagem da folha.
      </p>
    )
  }

  const reasons = result.review_reasons.length > 0
    ? result.review_reasons
    : []
  const selectedLayout = result.layout_id
  const qrPayloadLayout = qrLayoutId(result)
  const attendance = result.attendance.value === null
    ? 'Não reconhecida'
    : String(result.attendance.value).padStart(2, '0')
  const studentMatch = result.student_match
  const grade = result.grade

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={result.status === 'needs_review' ? 'warning' : 'info'}>
            {result.status === 'needs_review' ? 'Em revisão' : 'Leitura concluída'}
          </Badge>
          <span className="text-xs text-muted-foreground">Modelo: {selectedLayout}</span>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onReset}>
          <RefreshCw className="size-3.5" />
          Ler outra folha
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border bg-muted/40 p-3">
          <p className="text-xs font-semibold text-muted-foreground">Número do aluno</p>
          <p className="mt-1 text-xl font-bold">{attendance}</p>
        </div>
        <div className="rounded-lg border bg-muted/40 p-3">
          <p className="text-xs font-semibold text-muted-foreground">QR e modelo da folha</p>
          <p className="mt-1 text-sm font-semibold">{qrLabel(result.qr.state)}</p>
          <p className="mt-0.5 break-all text-xs text-muted-foreground">
            Layout no QR: {qrPayloadLayout ?? 'não informado'}
          </p>
        </div>
      </div>

      {studentMatch && (
        studentMatch.status === 'matched' && studentMatch.student ? (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
            <p className="text-xs font-semibold text-muted-foreground">
              Aluno identificado pelo número {String(studentMatch.student.student_number).padStart(2, '0')}
            </p>
            <p className="mt-1 text-base font-bold">{studentMatch.student.name}</p>
            {studentMatch.student.enrollment_code && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Matrícula: {studentMatch.student.enrollment_code}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              Aluno não identificado
            </p>
            <p className="mt-1 text-xs text-amber-900 dark:text-amber-200">
              {studentMatch.status === 'attendance_unreadable'
                ? 'O número do aluno não foi reconhecido na folha. Nenhuma nota foi registrada.'
                : `O número ${String(studentMatch.student_number ?? '—').padStart(2, '0')} não corresponde a nenhum aluno desta turma. Nenhuma nota foi registrada.`}
            </p>
          </div>
        )
      )}

      {grade && grade.status === 'saved' && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            Nota registrada automaticamente
          </p>
          <p className="mt-1 text-lg font-bold text-emerald-900 dark:text-emerald-100">
            {formatGrade(grade.value)} <span className="text-xs font-medium">de 10</span>
          </p>
          <p className="mt-0.5 text-xs text-emerald-900 dark:text-emerald-200">
            A nota foi salva na avaliação selecionada. A leitura continua sujeita à conferência.
          </p>
        </div>
      )}

      {grade && grade.status !== 'saved' && grade.status !== 'student_not_matched' && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            Nota não registrada automaticamente
          </p>
          <p className="mt-1 text-xs text-amber-900 dark:text-amber-200">
            {GRADE_MESSAGES[grade.status] ?? 'Confira a leitura e registre a nota manualmente.'}
          </p>
        </div>
      )}

      {result.score && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
          <p className="text-xs font-semibold text-muted-foreground">Acertos com o gabarito informado</p>
          <p className="mt-1 text-lg font-bold">
            {result.correct_count ?? formatNumber(result.score.value)} de {result.answers.length} questões
          </p>
          <p className="text-xs text-muted-foreground">
            Pontuação provisória: {formatNumber(result.score.value)} de {formatNumber(result.score.max)} — sujeita à conferência.
          </p>
        </div>
      )}

      {reasons.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            Avisos para revisão
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900 dark:text-amber-200">
            {reasons.map((reason) => (
              <li key={reason}>{REVIEW_REASON_LABELS[reason] ?? reason}</li>
            ))}
          </ul>
        </div>
      )}

      <section aria-label="Respostas reconhecidas" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Respostas reconhecidas</h3>
          <span className="text-xs text-muted-foreground">{result.answers.length} questões</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {result.answers.map((answer) => (
            <AnswerCard key={answer.question} answer={answer} />
          ))}
        </div>
      </section>
    </div>
  )
}

export function OmrCameraPage() {
  const camera = useOmrCamera()
  const { videoRef, active: cameraActive, error: cameraError, start: startCamera, stop: stopCamera, capture } = camera
  const preflightMutation = useOmrPreflight()
  const readMutation = useOmrRead()
  const templateMutation = useOmrTemplate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const filePickerScrollTopRef = useRef<number | null>(null)
  const location = useLocation()
  const navigate = useNavigate()

  const [readingContext, setReadingContext] = useState<OmrReadingContext | null>(null)
  const [setupOpen, setSetupOpen] = useState(true)
  const [questions, setQuestions] = useState('10')
  const [choices, setChoices] = useState('5')
  const [title, setTitle] = useState('')
  const [answerKey, setAnswerKey] = useState('')
  const [templateFormat, setTemplateFormat] = useState<OmrTemplateFormat>('pdf')
  const [copiesPerA4, setCopiesPerA4] = useState('1')
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof preflightMutation.mutateAsync>> | null>(null)
  const [result, setResult] = useState<OmrReadResult | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null)
  const resultSectionRef = useRef<HTMLDivElement>(null)

  const pending = preflightMutation.isPending || readMutation.isPending
  const templatePending = templateMutation.isPending
  const insecureContext = typeof window !== 'undefined' && window.isSecureContext === false

  useEffect(() => {
    setPreview(null)
  }, [questions, choices])

  useEffect(() => {
    if (!result) return
    const frame = requestAnimationFrame(() => {
      const section = resultSectionRef.current
      const scroller = section?.closest('main')
      if (section && scroller instanceof HTMLElement) {
        const sectionTop = section.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
        scroller.scrollTo({ top: Math.max(0, sectionTop - 24), behavior: 'smooth' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [result])

  useEffect(() => {
    const state = location.state as { openOmrSetup?: boolean } | null
    if (!state?.openOmrSetup) return
    setSetupOpen(true)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.pathname, location.state, navigate])

  function handleSetupComplete(next: OmrReadingContext) {
    const previous = readingContext
    const selectionChanged =
      !previous
      || previous.classId !== next.classId
      || previous.periodId !== next.periodId
      || previous.assessmentId !== next.assessmentId

    if (selectionChanged) {
      handleReset()
      setTitle((current) => {
        const trimmed = current.trim()
        if (!trimmed || (previous && trimmed === previous.assessmentName)) {
          return next.assessmentName
        }
        return current
      })
    } else if (!title.trim()) {
      setTitle(next.assessmentName)
    }

    setReadingContext(next)
    setSetupOpen(false)
  }

  function parseLayout(): { questions: number; choices: number } | null {
    const questionCount = Number(questions)
    const choiceCount = Number(choices)
    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 100) {
      setActionError('Informe de 1 a 100 questões para o modelo da folha.')
      return null
    }
    if (!Number.isInteger(choiceCount) || choiceCount < 2 || choiceCount > 5) {
      setActionError('Informe de 2 a 5 alternativas por questão.')
      return null
    }
    return { questions: questionCount, choices: choiceCount }
  }

  function parseAnswerKey(questionCount: number, choiceCount: number): string | undefined | null {
    const raw = answerKey.trim()
    if (!raw) return undefined
    const entries = raw.split(',').map((entry) => entry.trim().toUpperCase())
    if (entries.length !== questionCount) {
      setActionError(`O gabarito precisa ter ${questionCount} entradas, uma por questão.`)
      return null
    }
    const allowed = new Set(Array.from({ length: choiceCount }, (_, index) => String.fromCharCode(65 + index)))
    for (const entry of entries) {
      if (entry && !allowed.has(entry)) {
        setActionError(`Use apenas alternativas de A a ${String.fromCharCode(65 + choiceCount - 1)} no gabarito.`)
        return null
      }
    }
    return entries.join(',')
  }

  async function handleStartCamera() {
    setActionError(null)
    await startCamera()
  }

  function handleStopCamera() {
    stopCamera()
  }

  async function handleDownloadTemplate() {
    const layout = parseLayout()
    if (!layout) {
      setTemplateError('Revise a quantidade de questões e alternativas antes de gerar o modelo.')
      return
    }
    setActionError(null)
    setTemplateError(null)
    try {
      await templateMutation.mutateAsync({
        ...layout,
        ...(title.trim() ? { title: title.trim() } : {}),
        format: templateFormat,
        printSize: 'A4',
        copiesPerA4: Number(copiesPerA4),
      })
    } catch (error) {
      const message =
        error instanceof Error && !('response' in error)
          ? error.message
          : getOmrErrorMessage(error, 'Não foi possível gerar o modelo da folha.')
      setTemplateError(message)
    }
  }

  async function handlePreview() {
    const layout = parseLayout()
    if (!layout) return
    setActionError(null)
    const frame = await capture()
    if (!frame) {
      setActionError('Não foi possível capturar a imagem da câmera. Verifique se ela está ativa.')
      return
    }
    try {
      const data = await preflightMutation.mutateAsync({ file: frame, ...layout })
      setPreview(data)
    } catch (error) {
      setPreview(null)
      setActionError(getOmrErrorMessage(error, 'Não foi possível verificar o enquadramento da folha.'))
    }
  }

  async function runRead(file: Blob, layout: { questions: number; choices: number }, key: string | undefined) {
    setActionError(null)
    setPreview(null)
    try {
      const data = await readMutation.mutateAsync({
        file,
        ...layout,
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(key ? { answerKey: key } : {}),
        includeOverlay: true,
        ...(readingContext ? { classId: readingContext.classId, assessmentId: readingContext.assessmentId } : {}),
      })
      setResult(data)
    } catch (error) {
      setResult(null)
      setActionError(getOmrErrorMessage(error, 'Não foi possível ler a folha. Verifique o enquadramento e tente novamente.'))
    }
  }

  async function handleCaptureAndRead() {
    const layout = parseLayout()
    if (!layout) return
    const key = parseAnswerKey(layout.questions, layout.choices)
    if (key === null) return
    if (!cameraActive) {
      setActionError('Ative a câmera para capturar a folha ou envie uma imagem.')
      return
    }
    const frame = await capture()
    if (!frame) {
      setActionError('Não foi possível capturar a imagem da câmera. Verifique se ela está ativa.')
      return
    }
    await runRead(frame, layout, key)
  }

  async function handleFileSelected(file: File) {
    const layout = parseLayout()
    if (!layout) return
    const key = parseAnswerKey(layout.questions, layout.choices)
    if (key === null) return
    if (file.size > MAX_FILE_BYTES) {
      setActionError('A imagem excede o limite de 20 MB.')
      return
    }
    if (file.type && file.type !== 'image/jpeg' && file.type !== 'image/png') {
      setActionError('Envie uma imagem JPG ou PNG.')
      return
    }
    setSelectedFile({ name: file.name, size: file.size })
    await runRead(file, layout, key)
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    event.target.blur()
    restoreFilePickerScroll()
    if (file) await handleFileSelected(file)
  }

  function restoreFilePickerScroll() {
    const scrollTop = filePickerScrollTopRef.current
    filePickerScrollTopRef.current = null
    if (scrollTop === null) return
    requestAnimationFrame(() => {
      const scroller = document.querySelector('main')
      if (scroller instanceof HTMLElement) scroller.scrollTo({ top: scrollTop, behavior: 'auto' })
    })
  }

  function handleFilePickerOpen() {
    const scroller = document.querySelector('main')
    filePickerScrollTopRef.current = scroller instanceof HTMLElement ? scroller.scrollTop : null
    window.addEventListener('focus', restoreFilePickerScroll, { once: true })
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragOver(false)
    if (pending) return
    const file = event.dataTransfer.files?.[0]
    if (file) void handleFileSelected(file)
  }

  function handleReset() {
    setResult(null)
    setPreview(null)
    setActionError(null)
    setSelectedFile(null)
    setDragOver(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const copiesLabel = Number(copiesPerA4) > 1
    ? `${copiesPerA4} folhas por A4`
    : '1 folha A4'
  const templateFormatLabel = templateFormat === 'pdf' ? 'PDF' : 'PNG'

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      <PageHead
        title="Leitura de gabarito"
        subtitle="Gere o modelo da folha, capture ou envie a imagem e confira as respostas reconhecidas. O fluxo é guiado em três etapas e a imagem não é salva."
      />

      {insecureContext && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          A câmera só funciona em HTTPS ou localhost. Acesse o Íris por HTTPS neste dispositivo ou envie uma imagem da folha.
        </p>
      )}

      {readingContext ? (
        <>
          <Card size="sm">
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <dl className="flex flex-wrap items-start gap-x-6 gap-y-3 text-sm">
                <div className="min-w-0 space-y-0.5">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <GraduationCap className="size-3.5" aria-hidden="true" />
                    Turma
                  </dt>
                  <dd className="font-semibold text-foreground">
                    {readingContext.className}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">{readingContext.classShift}</span>
                  </dd>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    Período
                  </dt>
                  <dd className="font-semibold text-foreground">{readingContext.periodName}</dd>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <ClipboardList className="size-3.5" aria-hidden="true" />
                    Prova
                  </dt>
                  <dd className="font-semibold text-foreground">
                    {readingContext.assessmentName}
                    {readingContext.subjectName && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">{readingContext.subjectName}</span>
                    )}
                  </dd>
                </div>
              </dl>
              <Button type="button" variant="outline" size="sm" onClick={() => setSetupOpen(true)}>
                <Pencil className="size-3.5" aria-hidden="true" />
                Alterar seleção
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">1</span>
                    <Printer className="size-4 text-primary" aria-hidden="true" />
                    Modelo da folha
                  </CardTitle>
                  <CardDescription>
                    Configure o modelo, baixe o PDF ou PNG para imprimir em tamanho real e use a mesma configuração na leitura. O gabarito é opcional e serve apenas para contar acertos.
                  </CardDescription>
                </div>
                <Badge variant="outline">Etapa 1</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="omr-questions">Questões (1 a 100)</Label>
                  <Input
                    id="omr-questions"
                    type="number"
                    min={1}
                    max={100}
                    inputMode="numeric"
                    value={questions}
                    onChange={(event) => { setQuestions(event.target.value); setResult(null) }}
                    disabled={pending}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="omr-choices">Alternativas por questão (2 a 5)</Label>
                  <Input
                    id="omr-choices"
                    type="number"
                    min={2}
                    max={5}
                    inputMode="numeric"
                    value={choices}
                    onChange={(event) => { setChoices(event.target.value); setResult(null) }}
                    disabled={pending}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="omr-title">Título da folha (opcional)</Label>
                  <Input
                    id="omr-title"
                    value={title}
                    maxLength={120}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Avaliação bimestral"
                    disabled={pending}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="omr-answer-key">Gabarito (opcional)</Label>
                  <Input
                    id="omr-answer-key"
                    value={answerKey}
                    onChange={(event) => setAnswerKey(event.target.value)}
                    placeholder="Ex.: B,D,C,A,E"
                    disabled={pending}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Separe as alternativas por vírgula, uma por questão. Deixe em branco para mostrar apenas as marcações lidas.
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold">Gerar e baixar modelo de gabarito</p>
                    <p className="text-xs text-muted-foreground">
                      O arquivo é gerado pelo mesmo motor que lê as folhas, com os quatro marcadores e o QR do modelo.
                    </p>
                  </div>
                  <Badge variant="outline">Impressão</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="omr-template-format" className="text-xs text-muted-foreground">Formato do arquivo</Label>
                    <Select
                      value={templateFormat}
                      onValueChange={(value) => {
                        if (value !== 'pdf' && value !== 'png') return
                        setTemplateFormat(value)
                        if (value === 'png') setCopiesPerA4('1')
                      }}
                      items={[
                        { value: 'pdf', label: 'PDF — pronto para imprimir' },
                        { value: 'png', label: 'PNG — imagem de uma folha' },
                      ]}
                    >
                      <SelectTrigger id="omr-template-format" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pdf">PDF — pronto para imprimir</SelectItem>
                        <SelectItem value="png">PNG — imagem de uma folha</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="omr-template-layout" className="text-xs text-muted-foreground">Formato de impressão</Label>
                    <Select
                      value={copiesPerA4}
                      onValueChange={(value) => { if (value) setCopiesPerA4(value) }}
                      items={[
                        { value: '1', label: '1 folha A4 (tamanho real)' },
                        { value: '2', label: '2 folhas A5 na mesma A4' },
                        { value: '4', label: '4 folhas A6 na mesma A4' },
                        { value: '8', label: '8 folhas A7 na mesma A4' },
                        { value: '12', label: '12 folhas pequenas na mesma A4' },
                      ]}
                    >
                      <SelectTrigger id="omr-template-layout" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 folha A4 (tamanho real)</SelectItem>
                        <SelectItem value="2" disabled={templateFormat === 'png'}>2 folhas A5 na mesma A4</SelectItem>
                        <SelectItem value="4" disabled={templateFormat === 'png'}>4 folhas A6 na mesma A4</SelectItem>
                        <SelectItem value="8" disabled={templateFormat === 'png'}>8 folhas A7 na mesma A4</SelectItem>
                        <SelectItem value="12" disabled={templateFormat === 'png'}>12 folhas pequenas na mesma A4</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-md text-[11px] text-muted-foreground">
                    {Number(copiesPerA4) > 1
                      ? `${copiesLabel}: o sistema organiza as folhas para recorte. Imprima em 100%, sem “ajustar à página”. Para repetir folhas, use PDF.`
                      : 'Imprima em tamanho real (100%). Não ajuste a página no programa de impressão.'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDownloadTemplate()}
                    disabled={templatePending}
                  >
                    <Download className="size-4" aria-hidden="true" />
                    {templatePending
                      ? 'Gerando modelo...'
                      : `Baixar modelo ${templateFormatLabel} (${Number(copiesPerA4) > 1 ? `${copiesPerA4} por A4` : 'A4'})`}
                  </Button>
                </div>
                {templateError && (
                  <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {templateError}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">2</span>
                    <Camera className="size-4 text-primary" aria-hidden="true" />
                    Capturar ou enviar a folha
                    <Badge variant="outline">Câmera opcional</Badge>
                  </CardTitle>
                  <CardDescription>
                    Com a câmera ativa, enquadre a folha inteira incluindo os quatro marcadores e capture. Se preferir, envie uma foto JPG ou PNG abaixo.
                  </CardDescription>
                </div>
                <Badge variant="outline">Etapa 2</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative overflow-hidden rounded-lg border bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  aria-label="Prévia da câmera para leitura de gabarito"
                  className="aspect-video w-full object-contain"
                />
                {cameraActive && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-white/40"
                  />
                )}
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted px-4 text-center text-sm text-muted-foreground">
                    <CameraOff className="size-8" aria-hidden="true" />
                    <span>Enquadre a folha inteira, incluindo os quatro marcadores.</span>
                  </div>
                )}
              </div>

              {cameraError && (
                <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {cameraError}
                </p>
              )}

              {actionError && (
                <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {actionError}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {cameraActive ? (
                  <Button type="button" variant="outline" onClick={handleStopCamera} disabled={pending}>
                    <CameraOff className="size-4" />
                    Desligar câmera
                  </Button>
                ) : (
                  <Button type="button" onClick={() => void handleStartCamera()} disabled={pending}>
                    <Camera className="size-4" />
                    Ativar câmera
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handlePreview()}
                  disabled={!cameraActive || pending}
                >
                  <ScanLine className="size-4" />
                  {preflightMutation.isPending ? 'Verificando...' : 'Verificar enquadramento'}
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleCaptureAndRead()}
                  disabled={!cameraActive || pending}
                >
                  <Camera className="size-4" />
                  {readMutation.isPending ? 'Lendo folha...' : 'Capturar e ler'}
                </Button>
              </div>

              {preview && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm" aria-live="polite">
                  <Badge variant={preview.all_markers_visible ? 'success' : 'warning'}>
                    Marcadores {preview.markers.filter((id) => preview.expected_markers.includes(id)).length}/{preview.expected_markers.length}
                  </Badge>
                  <Badge variant={preview.laplacian_variance >= SHARP_LAPLACIAN_MIN ? 'success' : 'warning'}>
                    {preview.laplacian_variance >= SHARP_LAPLACIAN_MIN ? 'Imagem parece nítida' : 'Imagem instável'}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {preview.all_markers_visible
                      ? 'Os quatro marcadores estão visíveis.'
                      : 'Enquadre a folha inteira para aparecerem os quatro marcadores.'}
                  </span>
                </div>
              )}

              <div className="space-y-3 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="omr-file">Envie uma imagem da folha (JPG ou PNG)</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    disabled={pending || (!result && !preview && !selectedFile)}
                  >
                    <X className="size-3.5" />
                    Limpar leitura
                  </Button>
                </div>
                <label
                  htmlFor="omr-file"
                  aria-describedby="omr-file-hint"
                  onDragOver={(event) => {
                    event.preventDefault()
                    if (!pending) setDragOver(true)
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={cn(
                    'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-[background-color,border-color,box-shadow] sm:py-8',
                    pending
                      ? 'cursor-wait border-border bg-muted/30 opacity-80'
                      : dragOver
                        ? 'cursor-pointer border-primary bg-primary/5 shadow-sm'
                        : 'cursor-pointer border-border bg-muted/20 hover:border-primary/50 hover:bg-primary/5 has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30',
                  )}
                >
                  <input
                    ref={fileInputRef}
                    id="omr-file"
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    disabled={pending}
                    onClick={handleFilePickerOpen}
                    onChange={(event) => void handleFileChange(event)}
                  />
                  <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {pending ? (
                      <RefreshCw className="size-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="size-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {pending
                        ? 'Lendo a folha...'
                        : selectedFile
                          ? 'Enviar outra imagem da folha'
                          : 'Arraste a imagem aqui ou clique para selecionar'}
                    </p>
                    <p id="omr-file-hint" className="text-xs text-muted-foreground">
                      JPG ou PNG · até 20 MB e 40 megapixels · a imagem não é gravada
                    </p>
                  </div>
                  {selectedFile && !pending && (
                    <span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground">
                      <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-foreground">{selectedFile.name}</span>
                      <span className="shrink-0">{formatFileSize(selectedFile.size)}</span>
                    </span>
                  )}
                  {!pending && !selectedFile && (
                    <span className="inline-flex h-8 items-center gap-1 rounded-sm border border-border bg-background px-3 text-sm font-medium">
                      <Upload className="size-3.5" aria-hidden="true" />
                      Selecionar imagem
                    </span>
                  )}
                </label>
              </div>
            </CardContent>
          </Card>

          <div ref={resultSectionRef}>
          <Card aria-live="polite">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">3</span>
                    <ScanLine className="size-4 text-primary" aria-hidden="true" />
                    Resultado da leitura
                  </CardTitle>
                  <CardDescription>
                    Respostas, número do aluno, QR, avisos e assimilação da nota. Sempre confira antes de usar.
                  </CardDescription>
                </div>
                <Badge variant="outline">Etapa 3</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <ResultContent result={result} onReset={handleReset} pending={readMutation.isPending} />
            </CardContent>
          </Card>
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
              <ClipboardList className="size-7" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-base font-semibold">Selecione a turma e a prova</h2>
              <p className="text-sm text-muted-foreground">
                Para começar a leitura, escolha a turma, o período e a prova correspondente aos gabaritos.
              </p>
            </div>
            <Button type="button" onClick={() => setSetupOpen(true)}>
              <ScanLine className="size-4" aria-hidden="true" />
              Escolher turma e prova
            </Button>
          </CardContent>
        </Card>
      )}

      {setupOpen && (
        <OmrSetupDialog
          open={setupOpen}
          onOpenChange={setSetupOpen}
          initialContext={readingContext}
          onComplete={handleSetupComplete}
        />
      )}
    </div>
  )
}
