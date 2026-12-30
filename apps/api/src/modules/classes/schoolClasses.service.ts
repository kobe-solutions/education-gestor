import {
  findAllSchoolClassesRepository,
  findSchoolClassByIdRepository,
  createSchoolClassRepository,
  updateSchoolClassRepository,
  deleteSchoolClassRepository,
  addStudentToClassRepository,
  removeStudentFromClassRepository,
  findClassStudentLinkRepository,
  findStudentsByClassRepository,
  findStudentsByClassesRepository,
  countStudentsByClassesRepository,
  findClassesByStudentRepository,
  findStudentCurrentClassRepository,
  lockSchoolClassForUpdateRepository,
  countStudentsByClassRepository,
  moveStudentBetweenClassesRepository,
} from './schoolClasses.repository'
import {
  findDistinctTeachersByClassRepository,
  findSubjectsByClassRepository,
} from '../timetable/timetable.repository'
import { findStudentByIdRepository } from '../students/students.repository'
import { assignStudentNumbers } from './studentNumbers'
import { db } from '../../db'

type CreateSchoolClassServiceInput = {
  schoolId: string
  name: string
  shift: string
  serieId?: string
  academicYearId?: string
}

type UpdateSchoolClassServiceInput = {
  name?: string
  shift?: string
  serieId?: string | null
  academicYearId?: string | null
}

export async function listSchoolClassesService(schoolId: string) {
  const classes = await findAllSchoolClassesRepository(schoolId) as any[]
  if (classes.length === 0) return classes.map((c: any) => ({ ...c, studentCount: 0, students: [] }))
  const classIds = classes.map((c: any) => c.id)
  const [counts, studentRows] = await Promise.all([
    countStudentsByClassesRepository(classIds),
    findStudentsByClassesRepository(classIds),
  ])
  const studentsByClass = new Map<string, { id: string; name: string; enrollmentCode: string | null }[]>()
  for (const row of studentRows) {
    const list = studentsByClass.get(row.classId) ?? []
    list.push({ id: row.id, name: row.name, enrollmentCode: row.enrollmentCode })
    studentsByClass.set(row.classId, list)
  }
  return classes.map((c: any) => ({
    ...c,
    studentCount: counts[c.id] ?? 0,
    students: assignStudentNumbers(studentsByClass.get(c.id) ?? []),
  }))
}

export async function getSchoolClassService(schoolId: string, id: string) {
  const schoolClass = await findSchoolClassByIdRepository(schoolId, id)
  if (!schoolClass) throw new Error('Class not found')

  const [teachers, students, subjects] = await Promise.all([
    findDistinctTeachersByClassRepository(schoolId, id),
    findStudentsByClassRepository(id),
    findSubjectsByClassRepository(schoolId, id),
  ])

  return {
    ...schoolClass,
    teachers,
    subjects: subjects ?? [],
    students: assignStudentNumbers(students),
  }
}

export async function createSchoolClassService(input: CreateSchoolClassServiceInput) {
  return createSchoolClassRepository({
    schoolId: input.schoolId,
    name: input.name.trim(),
    shift: input.shift,
    serieId: input.serieId ?? null,
    academicYearId: input.academicYearId ?? null,
  })
}

export async function updateSchoolClassService(
  schoolId: string,
  id: string,
  input: UpdateSchoolClassServiceInput,
) {
  const schoolClass = await findSchoolClassByIdRepository(schoolId, id)
  if (!schoolClass) throw new Error('Class not found')
  const updated = await updateSchoolClassRepository(schoolId, id, input)
  if (!updated) throw new Error('Class not found')
  return updated
}

export async function deleteSchoolClassService(schoolId: string, id: string) {
  const schoolClass = await findSchoolClassByIdRepository(schoolId, id)
  if (!schoolClass) throw new Error('Class not found')
  await deleteSchoolClassRepository(schoolId, id)
}

export async function addStudentToClassService(schoolId: string, classId: string, studentId: string) {
  return db.transaction(async (tx) => {
    const lockedClass = await lockSchoolClassForUpdateRepository(schoolId, classId)
    if (!lockedClass) throw new Error('Class not found')

    const student = await findStudentByIdRepository(schoolId, studentId)
    if (!student) throw new Error('Student not found')

    const alreadyLinked = await findClassStudentLinkRepository(classId, studentId)
    if (alreadyLinked) throw new Error('Student already in class')

    const currentClass = await findStudentCurrentClassRepository(studentId, schoolId)
    if (currentClass && currentClass.classId !== classId) {
      throw new Error(`Student already enrolled in class ${currentClass.className}`)
    }

    const enrolled = await countStudentsByClassRepository(classId)
    const maxStudents = lockedClass.maxStudents ?? 40
    if (enrolled >= maxStudents) throw new Error('Class is full')

    return addStudentToClassRepository(classId, studentId)
  })
}

export async function removeStudentFromClassService(schoolId: string, classId: string, studentId: string) {
  const schoolClass = await findSchoolClassByIdRepository(schoolId, classId)
  if (!schoolClass) throw new Error('Class not found')

  const link = await findClassStudentLinkRepository(classId, studentId)
  if (!link) throw new Error('Student not in class')

  await removeStudentFromClassRepository(classId, studentId)
}

export async function moveStudentBetweenClassesService(schoolId: string, fromClassId: string, toClassId: string, studentId: string) {
  return moveStudentBetweenClassesRepository(schoolId, fromClassId, toClassId, studentId)
}

export async function listStudentClassesService(schoolId: string, studentId: string) {
  return findClassesByStudentRepository(schoolId, studentId)
}
