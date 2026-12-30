import { eq, and, sql, count, isNull, desc } from 'drizzle-orm'
import { db } from '../../db'
import { students, guardians, studentMedical, studentDocuments } from '../../db/schema'

// ─── Tipos ────────────────────────────────────────────────────────────────────

type CreateStudentInput = {
  schoolId: string
  name: string
  email?: string
  cpf?: string
  rg?: string
  birthDate?: string
  sex?: string
  bloodType?: string
  naturalidade?: string
  phone?: string
  motherName?: string
  fatherName?: string
  motherPhone?: string
  addressCep?: string
  addressStreet?: string
  addressNumber?: string
  addressComplement?: string
  addressNeighborhood?: string
  addressCity?: string
  addressState?: string
  comorbidities?: string
  observations?: string
  enrollmentCode: string
  internalCode?: string
  enrollmentDate?: string
}

type UpdateStudentInput = Partial<Omit<CreateStudentInput, 'schoolId' | 'enrollmentCode'>> & {
  enrollmentCode?: string
  enrollmentStatus?: string
  photoUrl?: string
}

type CreateGuardianInput = {
  studentId: string
  name: string
  email?: string
  phone?: string
  cpf?: string
  profession?: string
  relationship: string
  isResponsible: boolean
  isAuthorizedPickup: boolean
}

type UpsertMedicalInput = {
  schoolId: string
  studentId: string
  allergies?: string
  medications?: string
  foodRestrictions?: string
  diseases?: string
  medicalContact?: string
  additionalNotes?: string
}

type CreateDocumentInput = {
  schoolId: string
  studentId: string
  name: string
  type: string
  fileUrl: string
  fileSize?: number
  mimeType?: string
}

// ─── Campos comuns retornados ──────────────────────────────────────────────────

const studentFields = {
  id: students.id,
  schoolId: students.schoolId,
  name: students.name,
  email: students.email,
  cpf: students.cpf,
  rg: students.rg,
  birthDate: students.birthDate,
  sex: students.sex,
  bloodType: students.bloodType,
  naturalidade: students.naturalidade,
  photoUrl: students.photoUrl,
  phone: students.phone,
  motherName: students.motherName,
  fatherName: students.fatherName,
  motherPhone: students.motherPhone,
  addressCep: students.addressCep,
  addressStreet: students.addressStreet,
  addressNumber: students.addressNumber,
  addressComplement: students.addressComplement,
  addressNeighborhood: students.addressNeighborhood,
  addressCity: students.addressCity,
  addressState: students.addressState,
  comorbidities: students.comorbidities,
  observations: students.observations,
  enrollmentCode: students.enrollmentCode,
  internalCode: students.internalCode,
  enrollmentStatus: students.enrollmentStatus,
  enrollmentDate: students.enrollmentDate,
  createdAt: students.createdAt,
  updatedAt: students.updatedAt,
}

// ─── Matrícula auto-gerada ─────────────────────────────────────────────────────

export async function generateEnrollmentCodeRepository(schoolId: string): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `${year}`

  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(
      and(
        eq(students.schoolId, schoolId),
        sql`enrollment_code LIKE ${prefix + '%'}`,
      ),
    )

  const seq = (Number(result[0]?.count) ?? 0) + 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

// ─── Alunos ────────────────────────────────────────────────────────────────────

export async function findAllStudentsRepository(
  schoolId: string,
  opts: { limit?: number; offset?: number; search?: string; status?: string; sex?: string; minAge?: number; maxAge?: number } = {},
) {
  const { limit = 50, offset = 0 } = opts

  const conditions = [eq(students.schoolId, schoolId), isNull(students.deletedAt)]

  if (opts.search) {
    const term = `%${opts.search}%`
    conditions.push(sql`(${students.name} ILIKE ${term} OR ${students.email} ILIKE ${term} OR ${students.cpf} ILIKE ${term} OR ${students.enrollmentCode} ILIKE ${term})`)
  }

  if (opts.status) {
    conditions.push(eq(students.enrollmentStatus, opts.status))
  }

  if (opts.sex) {
    conditions.push(eq(students.sex, opts.sex))
  }

  if (opts.minAge) {
    const maxBirthDate = new Date()
    maxBirthDate.setFullYear(maxBirthDate.getFullYear() - opts.minAge)
    conditions.push(sql`${students.birthDate} <= ${maxBirthDate.toISOString().slice(0, 10)}`)
  }

  if (opts.maxAge) {
    const minBirthDate = new Date()
    minBirthDate.setFullYear(minBirthDate.getFullYear() - opts.maxAge - 1)
    conditions.push(sql`${students.birthDate} > ${minBirthDate.toISOString().slice(0, 10)}`)
  }

  const where = and(...conditions)

  const [data, [countResult]] = await Promise.all([
    db.select(studentFields).from(students)
      .where(where)
      .orderBy(desc(students.createdAt))
      .limit(limit).offset(offset),
    db.select({ total: count() }).from(students)
      .where(where),
  ])
  return { data, total: countResult.total }
}

export async function findStudentByIdRepository(schoolId: string, id: string) {
  const [student] = await db
    .select(studentFields)
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, id), isNull(students.deletedAt)))
    .limit(1)

  return student
}

export async function findStudentByEnrollmentCodeRepository(schoolId: string, enrollmentCode: string) {
  const [student] = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.enrollmentCode, enrollmentCode)))
    .limit(1)

  return student
}

export async function createStudentRepository(input: CreateStudentInput) {
  const [student] = await db
    .insert(students)
    .values(input)
    .returning(studentFields)

  return student
}

export async function updateStudentRepository(schoolId: string, id: string, input: UpdateStudentInput) {
  const [student] = await db
    .update(students)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(students.schoolId, schoolId), eq(students.id, id)))
    .returning(studentFields)

  return student
}

export async function deleteStudentRepository(schoolId: string, id: string) {
  await db.update(students).set({ deletedAt: new Date() }).where(and(eq(students.schoolId, schoolId), eq(students.id, id)))
}

export async function permanentDeleteStudentRepository(schoolId: string, id: string) {
  await db.delete(guardians).where(eq(guardians.studentId, id))
  await db.delete(studentMedical).where(eq(studentMedical.studentId, id))
  await db.delete(studentDocuments).where(eq(studentDocuments.studentId, id))
  await db.delete(students).where(and(eq(students.schoolId, schoolId), eq(students.id, id)))
}

// ─── Responsáveis / autorizados ────────────────────────────────────────────────

export async function createGuardianRepository(input: CreateGuardianInput) {
  const [guardian] = await db
    .insert(guardians)
    .values(input)
    .returning()

  return guardian
}

export async function updateGuardianRepository(id: string, studentId: string, input: Partial<CreateGuardianInput>) {
  const [guardian] = await db
    .update(guardians)
    .set(input)
    .where(and(eq(guardians.id, id), eq(guardians.studentId, studentId)))
    .returning()

  return guardian
}

export async function deleteGuardianRepository(id: string, studentId: string) {
  await db.delete(guardians).where(and(eq(guardians.id, id), eq(guardians.studentId, studentId)))
}

export async function findGuardiansByStudentIdRepository(studentId: string) {
  return db.select().from(guardians).where(eq(guardians.studentId, studentId))
}

// ─── Ficha médica ──────────────────────────────────────────────────────────────

export async function upsertMedicalRepository(input: UpsertMedicalInput) {
  const existing = await db
    .select({ id: studentMedical.id })
    .from(studentMedical)
    .where(eq(studentMedical.studentId, input.studentId))
    .limit(1)

  if (existing.length) {
    const [record] = await db
      .update(studentMedical)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(studentMedical.id, existing[0].id))
      .returning()
    return record
  }

  const [record] = await db.insert(studentMedical).values(input).returning()
  return record
}

export async function findMedicalByStudentRepository(schoolId: string, studentId: string) {
  const [record] = await db
    .select()
    .from(studentMedical)
    .where(and(eq(studentMedical.schoolId, schoolId), eq(studentMedical.studentId, studentId)))
    .limit(1)

  return record ?? null
}

// ─── Documentos ────────────────────────────────────────────────────────────────

export async function createDocumentRepository(input: CreateDocumentInput) {
  const [doc] = await db.insert(studentDocuments).values(input).returning()
  return doc
}

export async function findDocumentsByStudentRepository(schoolId: string, studentId: string) {
  return db
    .select()
    .from(studentDocuments)
    .where(and(eq(studentDocuments.schoolId, schoolId), eq(studentDocuments.studentId, studentId)))
}

export async function findDocumentByIdRepository(id: string) {
  const [doc] = await db
    .select()
    .from(studentDocuments)
    .where(eq(studentDocuments.id, id))
    .limit(1)

  return doc
}

export async function deleteDocumentRepository(id: string) {
  await db.delete(studentDocuments).where(eq(studentDocuments.id, id))
}

export async function findStudentProfileRepository(schoolId: string, studentId: string) {
  const [student, medical] = await Promise.all([
    findStudentByIdRepository(schoolId, studentId),
    findMedicalByStudentRepository(schoolId, studentId),
  ])
  if (!student) return null
  return { ...student, medical: medical ?? null }
}
