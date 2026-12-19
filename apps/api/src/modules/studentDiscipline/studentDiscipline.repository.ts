import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../../db'
import { students } from '../../db/schema/students'
import { studentWarnings } from '../../db/schema/studentWarnings'
import { studentOccurrences } from '../../db/schema/studentOccurrences'

export async function findActiveStudentRepository(schoolId: string, studentId: string) {
  const [student] = await db.select({ id: students.id }).from(students).where(and(
    eq(students.id, studentId),
    eq(students.schoolId, schoolId),
    isNull(students.deletedAt),
  )).limit(1)
  return student
}

export async function listStudentWarningsRepository(schoolId: string, studentId: string) {
  return db.select().from(studentWarnings).where(and(
    eq(studentWarnings.schoolId, schoolId),
    eq(studentWarnings.studentId, studentId),
  )).orderBy(desc(studentWarnings.issuedAt))
}

export async function createStudentWarningRepository(data: typeof studentWarnings.$inferInsert) {
  const [warning] = await db.insert(studentWarnings).values(data).returning()
  return warning
}

export async function listStudentOccurrencesRepository(schoolId: string, studentId: string) {
  return db.select().from(studentOccurrences).where(and(
    eq(studentOccurrences.schoolId, schoolId),
    eq(studentOccurrences.studentId, studentId),
  )).orderBy(desc(studentOccurrences.issuedAt))
}

export async function createStudentOccurrenceRepository(data: typeof studentOccurrences.$inferInsert) {
  const [occurrence] = await db.insert(studentOccurrences).values(data).returning()
  return occurrence
}
