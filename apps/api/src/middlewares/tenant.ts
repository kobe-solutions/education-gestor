import type { FastifyRequest, FastifyReply } from 'fastify'
import type { JwtPayload } from './authorize'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../db'
import { guardianAccountStudents, secretariaSchools, students } from '../db/schema'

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
      const [link] = await db.select({ id: secretariaSchools.id }).from(secretariaSchools)
        .where(and(eq(secretariaSchools.secretariaId, payload.secretariaId), eq(secretariaSchools.schoolId, schoolId))).limit(1)
      if (!link) return reply.status(403).send({ message: 'School access denied' })
      ;(request.user as Record<string, unknown>).schoolId = schoolId
    }
    return
  }

  if (payload.role === 'guardian') {
    const schoolId = request.headers['x-school-id'] as string | undefined
    if (!schoolId) {
      return reply.status(401).send({ message: 'Tenant not identified' })
    }
    const [link] = await db.select({ id: guardianAccountStudents.id }).from(guardianAccountStudents)
      .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
      .where(and(eq(guardianAccountStudents.guardianAccountId, payload.userId), eq(students.schoolId, schoolId), isNull(students.deletedAt))).limit(1)
    if (!link) return reply.status(403).send({ message: 'School access denied' })
    ;(request.user as Record<string, unknown>).schoolId = schoolId
    return
  }

  if (!payload.schoolId) {
    return reply.status(401).send({ message: 'Tenant not identified' })
  }
}
