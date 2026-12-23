import type { FastifyRequest, FastifyReply } from 'fastify'
import type { JwtPayload } from './authorize'

// Must be used after authenticate — JWT is already verified at this point.
// admin      → passes without schoolId or secretariaId
// secretaria → requires secretariaId in payload
// gestor / professor → requires schoolId in payload; guardian → selects school with X-School-Id
export async function injectTenant(request: FastifyRequest, reply: FastifyReply) {
  const payload = request.user as JwtPayload

  if (payload.role === 'admin') {
    return
  }

  if (payload.role === 'secretaria') {
    if (!payload.secretariaId) {
      return reply.status(401).send({ message: 'Tenant not identified' })
    }
    const schoolId = request.headers['x-school-id'] as string | undefined
    if (schoolId) {
      ;(request.user as Record<string, unknown>).schoolId = schoolId
    }
    return
  }

  if (payload.role === 'guardian') {
    const schoolId = request.headers['x-school-id'] as string | undefined
    if (!schoolId) {
      return reply.status(401).send({ message: 'Tenant not identified' })
    }
    ;(request.user as Record<string, unknown>).schoolId = schoolId
    return
  }

  if (!payload.schoolId) {
    return reply.status(401).send({ message: 'Tenant not identified' })
  }
}
