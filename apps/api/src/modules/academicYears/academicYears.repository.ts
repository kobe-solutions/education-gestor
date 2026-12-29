import { eq, and } from 'drizzle-orm'
import { db } from '../../db'
import { academicYears, schoolClasses } from '../../db/schema'

type CreateAcademicYearInput = {
  schoolId: string
  year: number
  name: string
  startDate: string
  endDate: string
  registrationStart?: string
  registrationEnd?: string
}

type UpdateAcademicYearInput = {
  name?: string
  startDate?: string
  endDate?: string
  registrationStart?: string | null
  registrationEnd?: string | null
}

const baseSelect = {
  id: academicYears.id,
  schoolId: academicYears.schoolId,
  year: academicYears.year,
  name: academicYears.name,
  startDate: academicYears.startDate,
  endDate: academicYears.endDate,
  registrationStart: academicYears.registrationStart,
  registrationEnd: academicYears.registrationEnd,
  status: academicYears.status,
  createdAt: academicYears.createdAt,
  updatedAt: academicYears.updatedAt,
}

export async function findAllAcademicYearsRepository(schoolId: string) {
  return db.select(baseSelect).from(academicYears).where(eq(academicYears.schoolId, schoolId))
}

export async function findAcademicYearByIdRepository(schoolId: string, id: string) {
  const [year] = await db
    .select(baseSelect)
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
    .limit(1)

  return year
}

export async function findActiveAcademicYearRepository(schoolId: string) {
  const [year] = await db
    .select(baseSelect)
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, 'active')))
    .limit(1)

  return year
}

export async function createAcademicYearRepository(input: CreateAcademicYearInput) {
  const [year] = await db
    .insert(academicYears)
    .values(input)
    .returning(baseSelect)

  return year
}

export async function updateAcademicYearRepository(
  schoolId: string,
  id: string,
  input: UpdateAcademicYearInput,
) {
  const [year] = await db
    .update(academicYears)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
    .returning(baseSelect)

  return year
}

export async function updateAcademicYearStatusRepository(
  schoolId: string,
  id: string,
  status: string,
) {
  const [year] = await db
    .update(academicYears)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
    .returning(baseSelect)

  return year
}

export async function activateAcademicYearRepository(
  schoolId: string,
  id: string,
  options: { closeActiveYear: boolean; copyClassesFromYearId?: string },
) {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select(baseSelect)
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
      .limit(1)
      .for('update')
    if (!target) throw new Error('Academic year not found')

    const [currentActive] = await tx
      .select(baseSelect)
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, 'active')))
      .limit(1)
      .for('update')

    if (currentActive && currentActive.id !== id) {
      if (!options.closeActiveYear) throw new Error('Já existe um ano letivo ativo nesta escola')
      await tx
        .update(academicYears)
        .set({ status: 'closed', updatedAt: new Date() })
        .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, currentActive.id)))
    }

    await tx
      .update(academicYears)
      .set({ status: 'active', updatedAt: new Date() })
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))

    let copiedClasses = 0
    const sourceYearId =
      options.copyClassesFromYearId ??
      (currentActive && currentActive.id !== id ? currentActive.id : undefined)

    if (sourceYearId && sourceYearId !== id) {
      const [sourceYear] = await tx
        .select({ id: academicYears.id })
        .from(academicYears)
        .where(
          and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, sourceYearId)),
        )
        .limit(1)
      if (!sourceYear) throw new Error('Academic year not found')

      const [sourceClasses, destinationClasses] = await Promise.all([
        tx
          .select({
            name: schoolClasses.name,
            shift: schoolClasses.shift,
            serieId: schoolClasses.serieId,
            maxStudents: schoolClasses.maxStudents,
          })
          .from(schoolClasses)
          .where(
            and(
              eq(schoolClasses.schoolId, schoolId),
              eq(schoolClasses.academicYearId, sourceYearId),
            ),
          ),
        tx
          .select({ name: schoolClasses.name })
          .from(schoolClasses)
          .where(
            and(
              eq(schoolClasses.schoolId, schoolId),
              eq(schoolClasses.academicYearId, id),
            ),
          ),
      ])

      const existingNames = new Set(destinationClasses.map((item) => item.name))
      const classesToCopy = sourceClasses
        .filter((item) => !existingNames.has(item.name))
        .map((item) => ({
          schoolId,
          academicYearId: id,
          name: item.name,
          shift: item.shift,
          serieId: item.serieId,
          maxStudents: item.maxStudents,
        }))

      if (classesToCopy.length > 0) {
        await tx.insert(schoolClasses).values(classesToCopy)
        copiedClasses = classesToCopy.length
      }
    }

    const [year] = await tx
      .select(baseSelect)
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
      .limit(1)

    return { year, copiedClasses }
  })
}

export async function deleteAcademicYearRepository(schoolId: string, id: string) {
  await db
    .delete(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
}
