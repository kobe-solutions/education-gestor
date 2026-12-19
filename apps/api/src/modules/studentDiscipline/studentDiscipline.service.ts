import {
  createStudentOccurrenceRepository,
  createStudentWarningRepository,
  findActiveStudentRepository,
  listStudentOccurrencesRepository,
  listStudentWarningsRepository,
} from './studentDiscipline.repository'
import type { CreateOccurrenceInput, CreateWarningInput } from './studentDiscipline.schema'

async function ensureStudentExists(schoolId: string, studentId: string) {
  const student = await findActiveStudentRepository(schoolId, studentId)
  if (!student) throw new Error('Student not found')
}

export async function listStudentWarningsService(schoolId: string, studentId: string) {
  await ensureStudentExists(schoolId, studentId)
  return listStudentWarningsRepository(schoolId, studentId)
}

export async function createStudentWarningService(schoolId: string, studentId: string, input: CreateWarningInput) {
  await ensureStudentExists(schoolId, studentId)
  return createStudentWarningRepository({ ...input, schoolId, studentId })
}

export async function listStudentOccurrencesService(schoolId: string, studentId: string) {
  await ensureStudentExists(schoolId, studentId)
  return listStudentOccurrencesRepository(schoolId, studentId)
}

export async function createStudentOccurrenceService(schoolId: string, studentId: string, input: CreateOccurrenceInput) {
  await ensureStudentExists(schoolId, studentId)
  return createStudentOccurrenceRepository({ ...input, schoolId, studentId })
}
