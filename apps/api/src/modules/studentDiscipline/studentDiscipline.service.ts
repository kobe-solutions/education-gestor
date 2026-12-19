import {
  createStudentOccurrenceRepository,
  createStudentWarningRepository,
  findActiveStudentRepository,
  listStudentOccurrencesRepository,
  listStudentWarningsRepository,
  searchDisciplineStudentsRepository,
} from './studentDiscipline.repository'
import type { CreateOccurrenceInput, CreateWarningInput } from './studentDiscipline.schema'

async function ensureStudentExists(schoolId: string, studentId: string, teacherId?: string) {
  const student = await findActiveStudentRepository(schoolId, studentId, teacherId)
  if (!student) throw new Error('Student not found')
}

export async function searchDisciplineStudentsService(schoolId: string, search: string, teacherId?: string) {
  return searchDisciplineStudentsRepository(schoolId, search.trim(), teacherId)
}

export async function listStudentWarningsService(schoolId: string, studentId: string, teacherId?: string) {
  await ensureStudentExists(schoolId, studentId, teacherId)
  return listStudentWarningsRepository(schoolId, studentId)
}

export async function createStudentWarningService(schoolId: string, studentId: string, input: CreateWarningInput, teacherId?: string) {
  await ensureStudentExists(schoolId, studentId, teacherId)
  return createStudentWarningRepository({ ...input, schoolId, studentId })
}

export async function listStudentOccurrencesService(schoolId: string, studentId: string, teacherId?: string) {
  await ensureStudentExists(schoolId, studentId, teacherId)
  return listStudentOccurrencesRepository(schoolId, studentId)
}

export async function createStudentOccurrenceService(schoolId: string, studentId: string, input: CreateOccurrenceInput, teacherId?: string) {
  await ensureStudentExists(schoolId, studentId, teacherId)
  return createStudentOccurrenceRepository({ ...input, schoolId, studentId })
}
