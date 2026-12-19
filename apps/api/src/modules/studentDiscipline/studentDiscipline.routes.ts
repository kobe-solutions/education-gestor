import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { authorizeRoles } from '../../middlewares/authorize'
import { getSchoolId } from '../../lib/routeHelpers'
import { handleRouteError, successHandler } from '../../lib/responseHandlers'
import { logAudit } from '../../lib/audit'
import type { TenantPayload } from '../../middlewares/authorize'
import {
  createOccurrenceSchema,
  createWarningSchema,
  studentDisciplineParamsSchema,
} from './studentDiscipline.schema'
import {
  createStudentOccurrenceService,
  createStudentWarningService,
  listStudentOccurrencesService,
  listStudentWarningsService,
} from './studentDiscipline.service'

const preHandler = [authenticate, injectTenant, authorizeRoles(['gestor', 'professor'])]

export async function studentDisciplineRoutes(app: FastifyInstance) {
  app.get('/students/:studentId/warnings', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = studentDisciplineParamsSchema.parse(request.params)
      const warnings = await listStudentWarningsService(getSchoolId(request), studentId)
      return successHandler(reply, 'Advertências carregadas com sucesso.', 200, warnings)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar as advertências.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })

  app.post('/students/:studentId/warnings', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = studentDisciplineParamsSchema.parse(request.params)
      const input = createWarningSchema.parse(request.body)
      const schoolId = getSchoolId(request)
      const warning = await createStudentWarningService(schoolId, studentId, input)
      const user = request.user as TenantPayload
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'student_warning', warning.id)
      return successHandler(reply, 'Advertência registrada com sucesso.', 201, warning)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da advertência são inválidos.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })

  app.get('/students/:studentId/occurrences', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = studentDisciplineParamsSchema.parse(request.params)
      const occurrences = await listStudentOccurrencesService(getSchoolId(request), studentId)
      return successHandler(reply, 'Ocorrências carregadas com sucesso.', 200, occurrences)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar as ocorrências.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })

  app.post('/students/:studentId/occurrences', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = studentDisciplineParamsSchema.parse(request.params)
      const input = createOccurrenceSchema.parse(request.body)
      const schoolId = getSchoolId(request)
      const occurrence = await createStudentOccurrenceService(schoolId, studentId, input)
      const user = request.user as TenantPayload
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'student_occurrence', occurrence.id)
      return successHandler(reply, 'Ocorrência registrada com sucesso.', 201, occurrence)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da ocorrência são inválidos.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })
}
