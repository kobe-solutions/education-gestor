import type { FastifyRequest } from 'fastify'
import type { JwtPayload } from '../middlewares/authorize'

export class MissingTenantError extends Error {
  readonly statusCode = 400
  constructor() {
    super('x-school-id header required for this operation')
  }
}

export function getSchoolId(request: FastifyRequest): string {
  const user = request.user as JwtPayload & { schoolId?: string }
  const requestedSchoolId = request.headers?.['x-school-id']
  const schoolId =
    user.role === 'admin' && typeof requestedSchoolId === 'string' ? requestedSchoolId : user.schoolId
  if (!schoolId) throw new MissingTenantError()
  return schoolId
}
