import { and, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../../db'
import { guardianAccountStudents, guardianAccounts, schools, students } from '../../db/schema'

const guardianAccountFields = {
  id: guardianAccounts.id,
  name: guardianAccounts.name,
  email: guardianAccounts.email,
  phone: guardianAccounts.phone,
  role: guardianAccounts.role,
  createdAt: guardianAccounts.createdAt,
  updatedAt: guardianAccounts.updatedAt,
}

export async function findGuardianAccountsBySchoolRepository(schoolId: string) {
  return db
    .select({
      ...guardianAccountFields,
      studentId: students.id,
      studentName: students.name,
    })
    .from(guardianAccounts)
    .innerJoin(guardianAccountStudents, eq(guardianAccountStudents.guardianAccountId, guardianAccounts.id))
    .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
    .where(and(eq(students.schoolId, schoolId), isNull(students.deletedAt)))
    .orderBy(guardianAccounts.name)
}

export async function findGuardianAccountForSchoolRepository(schoolId: string, guardianId: string) {
  const [guardian] = await db
    .selectDistinct(guardianAccountFields)
    .from(guardianAccounts)
    .innerJoin(guardianAccountStudents, eq(guardianAccountStudents.guardianAccountId, guardianAccounts.id))
    .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
    .where(and(eq(students.schoolId, schoolId), isNull(students.deletedAt), eq(guardianAccounts.id, guardianId)))
    .limit(1)

  return guardian
}

export async function findStudentsInSchoolRepository(schoolId: string, studentIds: string[]) {
  return db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), isNull(students.deletedAt), inArray(students.id, studentIds)))
}

export async function findGuardianAccountByEmailRepository(email: string) {
  const [guardian] = await db
    .select({ id: guardianAccounts.id, name: guardianAccounts.name })
    .from(guardianAccounts)
    .where(eq(guardianAccounts.email, email))
    .limit(1)
  return guardian
}

export async function findGuardianAccountByEmailWithPasswordRepository(email: string) {
  const [guardian] = await db
    .select({
      id: guardianAccounts.id,
      name: guardianAccounts.name,
      passwordHash: guardianAccounts.passwordHash,
    })
    .from(guardianAccounts)
    .where(eq(guardianAccounts.email, email))
    .limit(1)
  return guardian
}

export async function createGuardianAccountRepository(input: {
  name: string
  email: string
  phone: string
  passwordHash: string
  studentIds: string[]
}) {
  return db.transaction(async (tx) => {
    const [guardian] = await tx
      .insert(guardianAccounts)
      .values({ name: input.name, email: input.email, phone: input.phone, passwordHash: input.passwordHash })
      .returning(guardianAccountFields)

    await tx.insert(guardianAccountStudents).values(
      input.studentIds.map((studentId) => ({ guardianAccountId: guardian.id, studentId })),
    )

    return guardian
  })
}

export async function updateGuardianAccountRepository(
  schoolId: string,
  guardianId: string,
  input: { name?: string; email?: string; phone?: string; studentIds?: string[] },
) {
  return db.transaction(async (tx) => {
    const [guardian] = await tx
      .update(guardianAccounts)
      .set({
        ...(input.name !== undefined && { name: input.name }),
        ...(input.email !== undefined && { email: input.email }),
        ...(input.phone !== undefined && { phone: input.phone }),
        updatedAt: new Date(),
      })
      .where(eq(guardianAccounts.id, guardianId))
      .returning(guardianAccountFields)

    if (!guardian) return undefined

    if (input.studentIds) {
      const currentSchoolStudents = tx
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.schoolId, schoolId), isNull(students.deletedAt)))

      await tx
        .delete(guardianAccountStudents)
        .where(and(
          eq(guardianAccountStudents.guardianAccountId, guardianId),
          inArray(guardianAccountStudents.studentId, currentSchoolStudents),
        ))

      await tx.insert(guardianAccountStudents).values(
        input.studentIds.map((studentId) => ({ guardianAccountId: guardianId, studentId })),
      )
    }

    return guardian
  })
}

export async function deleteGuardianAccountRepository(guardianId: string) {
  await db.delete(guardianAccounts).where(eq(guardianAccounts.id, guardianId))
}

export async function isGuardianLinkedToSchoolRepository(guardianId: string, schoolId: string) {
  const [link] = await db
    .select({ id: guardianAccountStudents.id })
    .from(guardianAccountStudents)
    .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
    .where(and(
      eq(guardianAccountStudents.guardianAccountId, guardianId),
      eq(students.schoolId, schoolId),
      isNull(students.deletedAt),
    ))
    .limit(1)
  return Boolean(link)
}

export async function findGuardianStudentsRepository(guardianId: string) {
  return db
    .select({
      id: students.id,
      schoolId: students.schoolId,
      schoolName: schools.name,
      name: students.name,
      photoUrl: students.photoUrl,
      enrollmentCode: students.enrollmentCode,
      enrollmentStatus: students.enrollmentStatus,
    })
    .from(guardianAccountStudents)
    .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
    .innerJoin(schools, eq(schools.id, students.schoolId))
    .where(and(eq(guardianAccountStudents.guardianAccountId, guardianId), isNull(students.deletedAt)))
    .orderBy(schools.name, students.name)
}

export async function findGuardianAccountsByStudentRepository(studentId: string) {
  return db
    .select({
      id: guardianAccounts.id,
      name: guardianAccounts.name,
      email: guardianAccounts.email,
      phone: guardianAccounts.phone,
    })
    .from(guardianAccountStudents)
    .innerJoin(guardianAccounts, eq(guardianAccounts.id, guardianAccountStudents.guardianAccountId))
    .where(eq(guardianAccountStudents.studentId, studentId))
    .orderBy(guardianAccounts.name)
}

export async function findGuardianStudentRepository(guardianId: string, studentId: string) {
  const [student] = await db
    .select({ id: students.id, schoolId: students.schoolId })
    .from(guardianAccountStudents)
    .innerJoin(students, eq(students.id, guardianAccountStudents.studentId))
    .where(and(
      eq(guardianAccountStudents.guardianAccountId, guardianId),
      eq(students.id, studentId),
      isNull(students.deletedAt),
    ))
    .limit(1)
  return student
}

export async function updateGuardianPasswordRepository(guardianId: string, passwordHash: string) {
  const [guardian] = await db
    .update(guardianAccounts)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(guardianAccounts.id, guardianId))
    .returning({ id: guardianAccounts.id })
  return guardian
}
