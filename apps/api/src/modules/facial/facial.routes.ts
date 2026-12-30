import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { authorizeRoles, type TenantPayload } from '../../middlewares/authorize'
import { authenticateFacialDevice } from '../../middlewares/facialDeviceAuth'
import { getSchoolId } from '../../lib/routeHelpers'
import { logAudit } from '../../lib/audit'
import { errorHandler, handleRouteError, successHandler } from '../../lib/responseHandlers'
import { FacialEngineError, type EngineFile } from '../../lib/facialClient'
import {
  createFacialDeviceBodySchema,
  facialCheckinsQuerySchema,
  facialEnrollmentCaptureQuerySchema,
  facialStudentsQuerySchema,
  grantBiometricConsentBodySchema,
  updateFacialSettingsBodySchema,
} from './facial.schema'
import {
  FacialError,
  cancelEnrollmentCaptureService,
  captureEnrollmentService,
  createDeviceService,
  getFacialSettingsService,
  getFacialStatusService,
  grantBiometricConsentService,
  listCheckinsService,
  listDevicesService,
  listFacialStudentsOverviewService,
  recognizeByDeviceService,
  requestEnrollmentCaptureService,
  revokeBiometricConsentService,
  revokeDeviceService,
  rotateDeviceTokenService,
  updateFacialSettingsService,
} from './facial.service'

const gestorOnly = [authenticate, injectTenant, authorizeRoles(['gestor'])]
const schoolRead = [
  authenticate,
  injectTenant,
  authorizeRoles(['admin', 'secretaria', 'gestor', 'professor']),
]

function handleFacialEngineError(error: FacialEngineError): { message: string; status: number } {
  if (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 503) {
    return {
      message: 'Motor de reconhecimento facial indisponível ou não autorizado. Verifique a configuração no servidor.',
      status: 503,
    }
  }
  if (error.statusCode === 504) {
    return { message: 'Tempo esgotado ao comunicar com o motor facial. Tente novamente.', status: 504 }
  }
  if ([400, 404, 409, 413, 415, 422].includes(error.statusCode)) {
    const detail = error.message.trim()
    const isUsefulDetail = detail.length > 0 && !/^HTTP \d+$/.test(detail)
    return {
      message: isUsefulDetail
        ? detail.slice(0, 300)
        : 'O motor facial não aceitou a solicitação. Verifique os dados do aluno e as imagens enviadas.',
      status: 422,
    }
  }
  return { message: 'Não foi possível concluir a operação no motor facial.', status: 502 }
}

function handleFacialRouteError(reply: FastifyReply, error: unknown, fallback: string) {
  if (error instanceof FacialError) {
    return errorHandler(reply, error.message, error.statusCode)
  }
  if (error instanceof FacialEngineError) {
    const safe = handleFacialEngineError(error)
    return errorHandler(reply, safe.message, safe.status)
  }
  return handleRouteError(reply, error, fallback)
}

async function collectMultipartFiles(
  request: FastifyRequest,
  maxFiles: number,
): Promise<EngineFile[]> {
  const files: EngineFile[] = []
  for await (const part of request.files()) {
    files.push({
      buffer: await part.toBuffer(),
      mimetype: part.mimetype,
      filename: part.filename || 'frame.jpg',
    })
    if (files.length > maxFiles) {
      throw new FacialError(`Envie no máximo ${maxFiles} imagens`, 422)
    }
  }
  return files
}

function auditActor(request: FastifyRequest) {
  return request.user as TenantPayload
}

export async function facialRoutes(app: FastifyInstance) {
  app.get('/schools/facial-settings', { preHandler: schoolRead }, async (request, reply) => {
    try {
      const settings = await getFacialSettingsService(getSchoolId(request))
      return successHandler(reply, 'Configuração facial carregada com sucesso.', 200, settings)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar a configuração facial.')
    }
  })

  app.put('/schools/facial-settings', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const body = updateFacialSettingsBodySchema.parse(request.body)
      const result = await updateFacialSettingsService(schoolId, body)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'facial_settings', schoolId, body)
      return successHandler(reply, 'Configuração facial atualizada com sucesso.', 200, result)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Os dados da configuração facial são inválidos.')
    }
  })

  app.get('/facial/students', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const query = facialStudentsQuerySchema.parse(request.query)
      const students = await listFacialStudentsOverviewService(getSchoolId(request), {
        page: query.page,
        limit: query.limit,
        ...(query.search ? { search: query.search } : {}),
      })
      return successHandler(reply, 'Alunos para cadastro facial carregados com sucesso.', 200, students)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar os alunos para cadastro facial.')
    }
  })

  app.get('/students/:id/facial-status', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const status = await getFacialStatusService(getSchoolId(request), id)
      return successHandler(reply, 'Status facial carregado com sucesso.', 200, status)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar o status facial do aluno.')
    }
  })

  app.post('/students/:id/biometric-consent', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const body = grantBiometricConsentBodySchema.parse(request.body)
      const user = auditActor(request)
      const consent = await grantBiometricConsentService({
        schoolId,
        studentId: id,
        userId: user.userId,
        ...body,
      })
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'biometric_consent', consent.id, {
        studentId: id,
        documentRef: consent.documentRef,
        termsVersion: consent.termsVersion,
      })
      return successHandler(reply, 'Consentimento biométrico registrado com sucesso.', 201, consent)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Os dados do consentimento são inválidos.')
    }
  })

  app.post('/students/:id/biometric-consent/revoke', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const result = await revokeBiometricConsentService(schoolId, id)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'DELETE', 'biometric_consent', id)
      return successHandler(reply, 'Consentimento biométrico revogado com sucesso.', 200, result)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível revogar o consentimento.')
    }
  })

  app.post('/students/:id/facial-enrollment/request', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const enrollment = await requestEnrollmentCaptureService(schoolId, id)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'facial_enrollment', id, { status: 'capture_requested' })
      return successHandler(reply, 'Captura facial solicitada com sucesso.', 201, enrollment)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível solicitar a captura facial.')
    }
  })

  app.post('/students/:id/facial-enrollment/capture', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const query = facialEnrollmentCaptureQuerySchema.parse(request.query)
      const files = await collectMultipartFiles(request, 5)
      const user = auditActor(request)
      const result = await captureEnrollmentService({
        schoolId,
        studentId: id,
        userId: user.userId,
        files,
        begin: Boolean(query.begin),
        finalize: Boolean(query.finalize),
      })
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'facial_enrollment', id, {
        status: result.enrollment.status,
        templateCount: result.enrollment.templateCount,
      })
      return successHandler(reply, 'Imagens de cadastro facial processadas com sucesso.', 200, result)
    } catch (error) {
      if (error instanceof FacialEngineError) {
        request.log.warn(
          { facialEngineStatus: error.statusCode, facialEngineReason: error.message },
          'Motor facial recusou imagens de cadastro',
        )
      }
      return handleFacialRouteError(reply, error, 'Não foi possível enviar as imagens de cadastro facial.')
    }
  })

  app.post('/students/:id/facial-enrollment/cancel', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const result = await cancelEnrollmentCaptureService(schoolId, id)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'facial_enrollment', id, { status: result.enrollment?.status ?? 'cancelled' })
      return successHandler(reply, 'Captura facial cancelada.', 200, result)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível cancelar a captura facial.')
    }
  })

  app.get('/facial/devices', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const devices = await listDevicesService(getSchoolId(request))
      return successHandler(reply, 'Dispositivos faciais carregados com sucesso.', 200, devices)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar os dispositivos faciais.')
    }
  })

  app.post('/facial/devices', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const body = createFacialDeviceBodySchema.parse(request.body)
      const user = auditActor(request)
      const result = await createDeviceService({
        schoolId,
        userId: user.userId,
        name: body.name,
        location: body.location,
      })
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'facial_device', result.device.id, { name: result.device.name })
      return successHandler(reply, 'Dispositivo facial criado com sucesso.', 201, result)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Os dados do dispositivo são inválidos.')
    }
  })

  app.post('/facial/devices/:id/rotate', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const result = await rotateDeviceTokenService(schoolId, id)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'facial_device', id, { rotated: true })
      return successHandler(reply, 'Token do dispositivo rotacionado com sucesso.', 200, result)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível rotacionar o token do dispositivo.')
    }
  })

  app.delete('/facial/devices/:id', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { id } = request.params as { id: string }
      const device = await revokeDeviceService(schoolId, id)
      const user = auditActor(request)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'DELETE', 'facial_device', id)
      return successHandler(reply, 'Dispositivo facial revogado com sucesso.', 200, device)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível revogar o dispositivo.')
    }
  })

  app.get('/facial/checkins', { preHandler: schoolRead }, async (request, reply) => {
    try {
      const filters = facialCheckinsQuerySchema.parse(request.query)
      const user = request.user as TenantPayload
      const checkins = await listCheckinsService(getSchoolId(request), {
        ...filters,
        ...(user.role === 'professor' ? { teacherId: user.userId } : { includeTechnical: true }),
      })
      return successHandler(reply, 'Check-ins faciais carregados com sucesso.', 200, checkins)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar os check-ins faciais.')
    }
  })

  app.get('/school-classes/:id/facial-checkins', { preHandler: schoolRead }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const query = facialCheckinsQuerySchema.parse({ ...(request.query as object), classId: id })
      const user = request.user as TenantPayload
      const checkins = await listCheckinsService(getSchoolId(request), {
        ...query,
        ...(user.role === 'professor' ? { teacherId: user.userId } : { includeTechnical: true }),
      })
      return successHandler(reply, 'Check-ins faciais da turma carregados com sucesso.', 200, checkins)
    } catch (error) {
      return handleFacialRouteError(reply, error, 'Não foi possível carregar os check-ins faciais da turma.')
    }
  })

  app.post('/facial/recognize', { preHandler: [authenticateFacialDevice] }, async (request, reply) => {
    try {
      const device = request.facialDevice
      if (!device) return errorHandler(reply, 'Informe o token do dispositivo.', 401)
      const files = await collectMultipartFiles(request, 5)
      const query = request.query as { event_id?: string }
      const result = await recognizeByDeviceService({
        device,
        files,
        eventId: query.event_id,
      })
      return successHandler(reply, 'Reconhecimento facial processado.', 200, result)
    } catch (error) {
      if (error instanceof FacialEngineError) {
        request.log.warn(
          { facialEngineStatus: error.statusCode, facialEngineReason: error.message },
          'Motor facial recusou reconhecimento',
        )
      }
      return handleFacialRouteError(reply, error, 'Não foi possível processar o reconhecimento facial.')
    }
  })
}
