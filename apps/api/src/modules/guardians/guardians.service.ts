import { hashPassword } from '../../lib/crypto'
import {
  createGuardianAccountRepository,
  deleteGuardianAccountRepository,
  findGuardianAccountByEmailRepository,
  findGuardianAccountForSchoolRepository,
  findGuardianAccountsBySchoolRepository,
  findGuardianStudentRepository,
  findGuardianStudentsRepository,
  findStudentsInSchoolRepository,
  updateGuardianAccountRepository,
  updateGuardianPasswordRepository,
} from './guardians.repository'
import type { CreateGuardianAccountBody, UpdateGuardianAccountBody } from './guardians.schema'
import { getStudentProfileService } from '../students/students.service'
import { listStudentClassesService } from '../classes/schoolClasses.service'
import { listStudentTuitionsService } from '../financial/financial.service'
import { listDocumentsService } from '../students/students.service'

async function assertStudentsBelongToSchool(schoolId: string, studentIds: string[]) {
  const students = await findStudentsInSchoolRepository(schoolId, [...new Set(studentIds)])
  if (students.length !== new Set(studentIds).size) throw new Error('Student not found')
}

export async function listGuardianAccountsService(schoolId: string) {
  const rows = await findGuardianAccountsBySchoolRepository(schoolId)
  const accounts = new Map<string, {
    id: string
    name: string
    email: string
    phone: string | null
    role: string
    createdAt: Date
    updatedAt: Date
    students: { id: string; name: string }[]
  }>()

  for (const row of rows) {
    const account = accounts.get(row.id) ?? {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      students: [],
    }
    account.students.push({ id: row.studentId, name: row.studentName })
    accounts.set(row.id, account)
  }

  return [...accounts.values()]
}

export async function listMyStudentsService(guardianId: string) {
  return findGuardianStudentsRepository(guardianId)
}

export async function getMyStudentProfileService(guardianId: string, studentId: string) {
  const linkedStudent = await findGuardianStudentRepository(guardianId, studentId)
  if (!linkedStudent) throw new Error('Student not found')

  const [profile, classes, tuitions, documents] = await Promise.all([
    getStudentProfileService(linkedStudent.schoolId, linkedStudent.id),
    listStudentClassesService(linkedStudent.schoolId, linkedStudent.id),
    listStudentTuitionsService(linkedStudent.schoolId, linkedStudent.id),
    listDocumentsService(linkedStudent.schoolId, linkedStudent.id),
  ])
  if (!profile) throw new Error('Student not found')
  return { ...profile, classes, tuitions, documents }
}

export async function createGuardianAccountService(schoolId: string, input: CreateGuardianAccountBody) {
  await assertStudentsBelongToSchool(schoolId, input.studentIds)

  const email = input.email.toLowerCase().trim()
  if (await findGuardianAccountByEmailRepository(email)) throw new Error('Guardian email already exists')

  return createGuardianAccountRepository({
    name: input.name.trim(),
    email,
    phone: input.phone.trim(),
    passwordHash: hashPassword(input.password),
    studentIds: [...new Set(input.studentIds)],
  })
}

export async function updateGuardianAccountService(
  schoolId: string,
  guardianId: string,
  input: UpdateGuardianAccountBody,
) {
  if (!await findGuardianAccountForSchoolRepository(schoolId, guardianId)) throw new Error('Guardian not found')
  if (input.studentIds) await assertStudentsBelongToSchool(schoolId, input.studentIds)

  if (input.email) {
    const existing = await findGuardianAccountByEmailRepository(input.email.toLowerCase().trim())
    if (existing && existing.id !== guardianId) throw new Error('Guardian email already exists')
  }

  const updated = await updateGuardianAccountRepository(schoolId, guardianId, {
    ...(input.name !== undefined && { name: input.name.trim() }),
    ...(input.email !== undefined && { email: input.email.toLowerCase().trim() }),
    ...(input.phone !== undefined && { phone: input.phone.trim() }),
    ...(input.studentIds !== undefined && { studentIds: [...new Set(input.studentIds)] }),
  })
  if (!updated) throw new Error('Guardian not found')
  return updated
}

export async function deleteGuardianAccountService(schoolId: string, guardianId: string) {
  if (!await findGuardianAccountForSchoolRepository(schoolId, guardianId)) throw new Error('Guardian not found')
  await deleteGuardianAccountRepository(guardianId)
}

export async function changeGuardianPasswordService(guardianId: string, password: string) {
  const updated = await updateGuardianPasswordRepository(guardianId, hashPassword(password))
  if (!updated) throw new Error('Guardian not found')
}
