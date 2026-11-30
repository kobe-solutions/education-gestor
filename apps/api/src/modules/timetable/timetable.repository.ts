import { and, eq, gt, inArray, lt, ne, or } from 'drizzle-orm'
import { db } from '../../db'
import { timetableSlots, subjects, teachers, classPeriods } from '../../db/schema'

const slotFields = {
  id: timetableSlots.id,
  schoolId: timetableSlots.schoolId,
  classId: timetableSlots.classId,
  academicYearId: timetableSlots.academicYearId,
  classPeriodId: timetableSlots.classPeriodId,
  subjectId: timetableSlots.subjectId,
  teacherId: timetableSlots.teacherId,
  weekDay: timetableSlots.weekDay,
  createdAt: timetableSlots.createdAt,
}

const withJoins = {
  ...slotFields,
  subject: { id: subjects.id, name: subjects.name },
  teacher: { id: teachers.id, name: teachers.name },
  classPeriod: {
    id: classPeriods.id,
    name: classPeriods.name,
    startTime: classPeriods.startTime,
    endTime: classPeriods.endTime,
    order: classPeriods.order,
  },
}

type CreateInput = {
  schoolId: string
  classId: string
  academicYearId: string
  classPeriodId: string
  subjectId: string
  teacherId: string
  weekDay: string
}

export async function createTimetableSlotRepository(input: CreateInput) {
  const [slot] = await db.insert(timetableSlots).values(input).returning(slotFields)
  return slot
}

export async function createTimetableSlotsBatchRepository(inputs: CreateInput[]) {
  return db.insert(timetableSlots).values(inputs).returning(slotFields)
}

export async function listTimetableSlotsRepository(schoolId: string, classId: string) {
  return db
    .select(withJoins)
    .from(timetableSlots)
    .innerJoin(subjects, eq(timetableSlots.subjectId, subjects.id))
    .innerJoin(teachers, eq(timetableSlots.teacherId, teachers.id))
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.classId, classId)))
    .orderBy(timetableSlots.weekDay, classPeriods.order)
}

export async function findTimetableSlotByIdRepository(schoolId: string, id: string) {
  const [slot] = await db
    .select(withJoins)
    .from(timetableSlots)
    .innerJoin(subjects, eq(timetableSlots.subjectId, subjects.id))
    .innerJoin(teachers, eq(timetableSlots.teacherId, teachers.id))
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.id, id)))
    .limit(1)

  return slot
}

export async function findConflictingSlotRepository(
  teacherId: string,
  classId: string,
  weekDay: string,
  classPeriodId: string,
  academicYearId: string,
  excludeSlotId?: string,
  schoolId?: string,
) {
  const periodConditions = [eq(classPeriods.id, classPeriodId)]
  if (schoolId) periodConditions.push(eq(classPeriods.schoolId, schoolId))
  const [targetPeriod] = await db
    .select({ startTime: classPeriods.startTime, endTime: classPeriods.endTime })
    .from(classPeriods)
    .where(and(...periodConditions))
    .limit(1)

  if (!targetPeriod) return undefined

  const slotConditions = [
    or(eq(timetableSlots.teacherId, teacherId), eq(timetableSlots.classId, classId)),
    eq(timetableSlots.weekDay, weekDay),
    eq(timetableSlots.academicYearId, academicYearId),
    lt(classPeriods.startTime, targetPeriod.endTime),
    gt(classPeriods.endTime, targetPeriod.startTime),
  ]
  if (excludeSlotId) slotConditions.push(ne(timetableSlots.id, excludeSlotId))
  if (schoolId) slotConditions.push(eq(timetableSlots.schoolId, schoolId))

  const [conflict] = await db
    .select({ id: timetableSlots.id })
    .from(timetableSlots)
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(...slotConditions))
    .limit(1)

  return conflict
}

export async function listTeacherSlotTimesByDaysRepository(
  schoolId: string,
  teacherId: string,
  academicYearId: string,
  weekDays: string[],
) {
  return db.select({
    id: timetableSlots.id,
    weekDay: timetableSlots.weekDay,
    startTime: classPeriods.startTime,
    endTime: classPeriods.endTime,
  })
    .from(timetableSlots)
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(
      eq(timetableSlots.schoolId, schoolId),
      eq(timetableSlots.teacherId, teacherId),
      eq(timetableSlots.academicYearId, academicYearId),
      inArray(timetableSlots.weekDay, weekDays),
    ))
}

export async function listClassSlotTimesByDaysRepository(
  schoolId: string,
  classId: string,
  academicYearId: string,
  weekDays: string[],
) {
  return db.select({
    id: timetableSlots.id,
    weekDay: timetableSlots.weekDay,
    startTime: classPeriods.startTime,
    endTime: classPeriods.endTime,
  })
    .from(timetableSlots)
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(
      eq(timetableSlots.schoolId, schoolId),
      eq(timetableSlots.classId, classId),
      eq(timetableSlots.academicYearId, academicYearId),
      inArray(timetableSlots.weekDay, weekDays),
    ))
}

export async function listClassPeriodTimesRepository(schoolId: string, ids: string[]) {
  return db.select({
    id: classPeriods.id,
    name: classPeriods.name,
    startTime: classPeriods.startTime,
    endTime: classPeriods.endTime,
  })
    .from(classPeriods)
    .where(and(eq(classPeriods.schoolId, schoolId), inArray(classPeriods.id, ids)))
}

export async function updateTimetableSlotRepository(
  schoolId: string,
  id: string,
  input: { classPeriodId?: string; subjectId?: string; teacherId?: string; weekDay?: string },
) {
  const [slot] = await db
    .update(timetableSlots)
    .set(input)
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.id, id)))
    .returning(slotFields)

  return slot
}

export async function deleteTimetableSlotRepository(schoolId: string, id: string) {
  await db
    .delete(timetableSlots)
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.id, id)))
}

export async function listAllTimetableSlotsRepository(schoolId: string) {
  return db
    .select(withJoins)
    .from(timetableSlots)
    .innerJoin(subjects, eq(timetableSlots.subjectId, subjects.id))
    .innerJoin(teachers, eq(timetableSlots.teacherId, teachers.id))
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(eq(timetableSlots.schoolId, schoolId))
    .orderBy(timetableSlots.classId, timetableSlots.weekDay, classPeriods.order)
}

export async function findDistinctTeachersByClassRepository(schoolId: string, classId: string) {
  return db
    .selectDistinct({ id: teachers.id, name: teachers.name, email: teachers.email })
    .from(timetableSlots)
    .innerJoin(teachers, eq(timetableSlots.teacherId, teachers.id))
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.classId, classId)))
}

export async function findSubjectsByClassRepository(schoolId: string, classId: string) {
  return db
    .selectDistinct({ id: subjects.id, name: subjects.name })
    .from(timetableSlots)
    .innerJoin(subjects, eq(timetableSlots.subjectId, subjects.id))
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.classId, classId)))
    .orderBy(subjects.name)
}

export async function listTimetableSlotsByTeacherRepository(schoolId: string, teacherId: string) {
  return db
    .select(withJoins)
    .from(timetableSlots)
    .innerJoin(subjects, eq(timetableSlots.subjectId, subjects.id))
    .innerJoin(teachers, eq(timetableSlots.teacherId, teachers.id))
    .innerJoin(classPeriods, eq(timetableSlots.classPeriodId, classPeriods.id))
    .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.teacherId, teacherId)))
    .orderBy(timetableSlots.weekDay, classPeriods.order)
}
