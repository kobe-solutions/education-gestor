import { useState } from 'react'
import { Link } from 'react-router'
import { Camera, Link2, ScanFace, Trash2 } from 'lucide-react'
import type { FacialEnrollmentStatus } from '@education-gestor/types'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import { extractErrorMessage } from '../../../lib/errors'
import { toast } from '../../../lib/toast'
import {
  useCancelFacialEnrollment,
  useRequestFacialEnrollment,
  useStudentFacialStatus,
} from '../hooks/useFacial'
import { FacialCaptureDialog } from './FacialCaptureDialog'

const ENROLLMENT_LABELS: Record<FacialEnrollmentStatus, string> = {
  not_enrolled: 'Não cadastrado',
  capture_requested: 'Captura pendente',
  active: 'Ativo',
  failed: 'Falha na captura',
  revoked: 'Revogado',
}

const ENROLLMENT_BADGE: Record<FacialEnrollmentStatus, 'success' | 'warning' | 'danger' | 'outline'> = {
  not_enrolled: 'outline',
  capture_requested: 'warning',
  active: 'success',
  failed: 'danger',
  revoked: 'danger',
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR')
}

interface FacialStudentCardProps {
  studentId: string
  studentName: string
}

export function FacialStudentCard({ studentId, studentName }: FacialStudentCardProps) {
  const { data: status, isLoading, isError } = useStudentFacialStatus(studentId)
  const requestEnrollment = useRequestFacialEnrollment(studentId)
  const cancelEnrollment = useCancelFacialEnrollment(studentId)

  const [captureOpen, setCaptureOpen] = useState(false)

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ScanFace className="h-4 w-4 text-primary" />
            Reconhecimento facial
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-8 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (isError || !status) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ScanFace className="h-4 w-4 text-primary" />
            Reconhecimento facial
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Não foi possível carregar a situação facial deste aluno.
          </p>
        </CardContent>
      </Card>
    )
  }

  const enrollment = status.enrollment
  const enrollmentStatus = enrollment?.status ?? 'not_enrolled'
  const canCapture =
    status.schoolEnabled &&
    status.engineConfigured &&
    status.enrollmentStatus === 'active'

  const captureDisabledReason = !status.schoolEnabled
    ? 'Reconhecimento facial desativado na escola.'
    : !status.engineConfigured
      ? 'Motor facial não configurado no servidor.'
      : status.enrollmentStatus !== 'active'
        ? 'Aluno não está com matrícula ativa.'
        : undefined

  function handleOpenCapture() {
    if (enrollmentStatus === 'active') {
      setCaptureOpen(true)
      return
    }
    requestEnrollment.mutate(undefined, {
      onSuccess: () => setCaptureOpen(true),
      onError: (err) => {
        toast.error(extractErrorMessage(err, 'Não foi possível iniciar o cadastro facial.'))
      },
    })
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ScanFace className="h-4 w-4 text-primary" />
            Reconhecimento facial
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!status.schoolEnabled && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <p>O reconhecimento facial está desativado para esta escola.</p>
              <Link to="/facial" className={buttonVariants({ variant: 'outline', size: 'xs', className: 'mt-2' })}>
                Abrir configuração facial
              </Link>
            </div>
          )}
          {status.schoolEnabled && !status.engineConfigured && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              O motor facial não está configurado no servidor. Cadastro e reconhecimento ficarão indisponíveis.
            </p>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">Cadastro facial</p>
              <Badge variant={ENROLLMENT_BADGE[enrollmentStatus]}>
                {ENROLLMENT_LABELS[enrollmentStatus]}
              </Badge>
            </div>
            {enrollment ? (
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  Modelos faciais cadastrados: <strong>{enrollment.templateCount}</strong>
                </p>
                {enrollment.lastEnrolledAt && (
                  <p>Último cadastro em {formatDateTime(enrollment.lastEnrolledAt)}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Este aluno ainda não possui cadastro facial.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="xs"
                disabled={!canCapture || requestEnrollment.isPending || cancelEnrollment.isPending}
                title={captureDisabledReason}
                onClick={handleOpenCapture}
              >
                <Camera className="h-3.5 w-3.5" />
                {enrollmentStatus === 'active' ? 'Recapturar facial' : 'Cadastrar facial'}
              </Button>
              {enrollmentStatus === 'capture_requested' && (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={cancelEnrollment.isPending}
                  onClick={() => cancelEnrollment.mutate()}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Cancelar captura
                </Button>
              )}
            </div>
            {captureDisabledReason && (
              <p className="text-[11px] text-muted-foreground">{captureDisabledReason}</p>
            )}
          </div>

          <p className="flex items-start gap-1.5 border-t pt-3 text-[11px] text-muted-foreground">
            <Link2 className="mt-0.5 h-3 w-3 shrink-0" />
            As imagens são processadas apenas em memória. A foto comum do aluno não é usada como
            modelo biométrico.
          </p>
        </CardContent>
      </Card>

      <FacialCaptureDialog
        open={captureOpen}
        onOpenChange={setCaptureOpen}
        studentId={studentId}
        studentName={studentName}
      />
    </>
  )
}
