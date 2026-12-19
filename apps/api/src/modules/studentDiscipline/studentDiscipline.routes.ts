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
  searchDisciplineStudentsQuerySchema,
  studentDisciplineParamsSchema,
} from './studentDiscipline.schema'
import {
  createStudentOccurrenceService,
  createStudentWarningService,
  listStudentOccurrencesService,
  listStudentWarningsService,
  searchDisciplineStudentsService,
} from './studentDiscipline.service'

const preHandler = [authenticate, injectTenant, authorizeRoles(['gestor', 'professor'])]

export async function studentDisciplineRoutes(app: FastifyInstance) {
  app.get('/student-discipline/students', { preHandler }, async (request, reply) => {
    try {
      const { search } = searchDisciplineStudentsQuerySchema.parse(request.query)
      const user = request.user as TenantPayload
      const students = await searchDisciplineStudentsService(
        getSchoolId(request),
        search,
        user.role === 'professor' ? user.userId : undefined,
      )
      return successHandler(reply, 'Alunos encontrados com sucesso.', 200, students)
    } catch (error) {
      return handleRouteError(reply, error, 'Informe um nome válido para buscar alunos.')
    }
  })

  app.get('/students/:studentId/warnings', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = studentDisciplineParamsSchema.parse(request.params)
      const user = request.user as TenantPayload
      const warnings = await listStudentWarningsService(getSchoolId(request), studentId, user.role === 'professor' ? user.userId : undefined)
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
      const user = request.user as TenantPayload
      const warning = await createStudentWarningService(schoolId, studentId, input, user.role === 'professor' ? user.userId : undefined)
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
      const user = request.user as TenantPayload
      const occurrences = await listStudentOccurrencesService(getSchoolId(request), studentId, user.role === 'professor' ? user.userId : undefined)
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
      const user = request.user as TenantPayload
      const occurrence = await createStudentOccurrenceService(schoolId, studentId, input, user.role === 'professor' ? user.userId : undefined)
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'student_occurrence', occurrence.id)
      return successHandler(reply, 'Ocorrência registrada com sucesso.', 201, occurrence)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da ocorrência são inválidos.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })
}
