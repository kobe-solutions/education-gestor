import { and, desc, eq, ilike, isNull } from 'drizzle-orm'
import { db } from '../../db'
import { students } from '../../db/schema/students'
import { classStudents } from '../../db/schema/classRelations'
import { schoolClasses } from '../../db/schema/schoolClasses'
import { timetableSlots } from '../../db/schema/timetableSlots'
import { studentWarnings } from '../../db/schema/studentWarnings'
import { studentOccurrences } from '../../db/schema/studentOccurrences'

export async function findActiveStudentRepository(schoolId: string, studentId: string, teacherId?: string) {
  const conditions = [
    eq(students.id, studentId),
    eq(students.schoolId, schoolId),
    isNull(students.deletedAt),
  ]
  const query = teacherId
    ? db.selectDistinct({ id: students.id }).from(students)
      .innerJoin(classStudents, eq(classStudents.studentId, students.id))
      .innerJoin(schoolClasses, and(eq(schoolClasses.id, classStudents.classId), eq(schoolClasses.schoolId, schoolId)))
      .innerJoin(timetableSlots, and(eq(timetableSlots.classId, schoolClasses.id), eq(timetableSlots.teacherId, teacherId)))
      .where(and(...conditions))
    : db.select({ id: students.id }).from(students).where(and(...conditions))
  const [student] = await query.limit(1)
  return student
}

export async function searchDisciplineStudentsRepository(schoolId: string, search: string, teacherId?: string) {
  const conditions = [
    eq(students.schoolId, schoolId),
    isNull(students.deletedAt),
    eq(students.enrollmentStatus, 'active'),
    ilike(students.name, `${search}%`),
  ]

  if (teacherId) {
    return db.selectDistinct({ id: students.id, name: students.name }).from(students)
      .innerJoin(classStudents, eq(classStudents.studentId, students.id))
      .innerJoin(schoolClasses, and(eq(schoolClasses.id, classStudents.classId), eq(schoolClasses.schoolId, schoolId)))
      .innerJoin(timetableSlots, and(eq(timetableSlots.classId, schoolClasses.id), eq(timetableSlots.teacherId, teacherId)))
      .where(and(...conditions))
      .orderBy(students.name)
      .limit(50)
  }

  return db.select({ id: students.id, name: students.name }).from(students)
    .where(and(...conditions))
    .orderBy(students.name)
    .limit(50)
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
