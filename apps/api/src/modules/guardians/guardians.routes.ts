import type { FastifyInstance } from 'fastify'
import { authorizeRoles, type GuardianPayload, type TenantPayload } from '../../middlewares/authorize'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { getSchoolId } from '../../lib/routeHelpers'
import { handleRouteError, successHandler } from '../../lib/responseHandlers'
import { logAudit } from '../../lib/audit'
import { changeGuardianPasswordBodySchema, createGuardianAccountBodySchema, updateGuardianAccountBodySchema } from './guardians.schema'
import {
  changeGuardianPasswordService,
  createGuardianAccountService,
  deleteGuardianAccountService,
  getMyStudentProfileService,
  listMyStudentsService,
  listGuardianAccountsService,
  updateGuardianAccountService,
} from './guardians.service'

const gestorOnly = [authenticate, authorizeRoles(['gestor']), injectTenant]
const guardianOnly = [authenticate, authorizeRoles(['guardian'])]

export async function guardiansRoutes(app: FastifyInstance) {
  app.get('/guardians/me/students', { preHandler: guardianOnly }, async (request, reply) => {
    const guardianId = (request.user as GuardianPayload).userId
    const students = await listMyStudentsService(guardianId)
    return successHandler(reply, 'Estudantes carregados com sucesso.', 200, students)
  })

  app.get('/guardians/me/students/:studentId', { preHandler: guardianOnly }, async (request, reply) => {
    try {
      const { studentId } = request.params as { studentId: string }
      const guardianId = (request.user as GuardianPayload).userId
      const student = await getMyStudentProfileService(guardianId, studentId)
      return successHandler(reply, 'Ficha do estudante carregada com sucesso.', 200, student)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar a ficha do estudante.', [
        { message: 'Student not found', status: 404 },
      ])
    }
  })

  app.get('/guardians', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const guardians = await listGuardianAccountsService(getSchoolId(request))
      return successHandler(reply, 'Responsáveis carregados com sucesso.', 200, guardians)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar os responsáveis.')
    }
  })

  app.post('/guardians', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const body = createGuardianAccountBodySchema.parse(request.body)
      const schoolId = getSchoolId(request)
      const guardian = await createGuardianAccountService(schoolId, body)
      const user = request.user as TenantPayload
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'CREATE', 'guardian', guardian.id)
      return successHandler(reply, 'Responsável cadastrado com sucesso.', 201, guardian)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados do responsável são inválidos.', [
        { message: 'Student not found', status: 404 },
        { message: 'Guardian email already exists', status: 409, responseMessage: 'Já existe uma conta de responsável com este e-mail.' },
      ])
    }
  })

  app.put('/guardians/me/password', { preHandler: guardianOnly }, async (request, reply) => {
    try {
      const body = changeGuardianPasswordBodySchema.parse(request.body)
      const guardianId = (request.user as GuardianPayload).userId
      await changeGuardianPasswordService(guardianId, body.password)
      await logAudit({ userId: guardianId, userRole: 'guardian' }, 'UPDATE', 'guardian', guardianId, { passwordChanged: true })
      return successHandler(reply, 'Senha atualizada com sucesso.', 200, null)
    } catch (error) {
      return handleRouteError(reply, error, 'A senha informada é inválida.', [
        { message: 'Guardian not found', status: 404 },
      ])
    }
  })

  app.put('/guardians/:id', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const body = updateGuardianAccountBodySchema.parse(request.body)
      const schoolId = getSchoolId(request)
      const guardian = await updateGuardianAccountService(schoolId, id, body)
      const user = request.user as TenantPayload
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'UPDATE', 'guardian', id)
      return successHandler(reply, 'Responsável atualizado com sucesso.', 200, guardian)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados do responsável são inválidos.', [
        { message: 'Guardian not found', status: 404 },
        { message: 'Student not found', status: 404 },
        { message: 'Guardian email already exists', status: 409, responseMessage: 'Já existe uma conta de responsável com este e-mail.' },
      ])
    }
  })

  app.delete('/guardians/:id', { preHandler: gestorOnly }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const schoolId = getSchoolId(request)
      await deleteGuardianAccountService(schoolId, id)
      const user = request.user as TenantPayload
      await logAudit({ userId: user.userId, userRole: user.role, schoolId }, 'DELETE', 'guardian', id)
      return successHandler(reply, 'Conta do responsável excluída com sucesso.', 200, null)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível desvincular o responsável.', [
        { message: 'Guardian not found', status: 404 },
      ])
    }
  })
}
