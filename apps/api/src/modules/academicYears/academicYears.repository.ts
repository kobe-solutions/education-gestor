import { eq, and, inArray, count, asc } from 'drizzle-orm'
import { db } from '../../db'
import {
  academicYears,
  academicPeriods,
  assessments,
  attendances,
  classStudents,
  grades,
  periodGradeConfigs,
  schoolClasses,
  schools,
  series,
  students,
  timetableSlots,
} from '../../db/schema'
import { findPromotionDestination } from './promotionRules'

type PromotionSummary = {
  promoted: number
  held: number
  terminalSeries: number
  alreadyPlaced: number
  blockedReason?: string
  decisions: Array<{
    studentId: string
    studentName: string
    outcome: 'promoted' | 'held' | 'terminal' | 'already_placed'
    reason: string
    targetClassId?: string
  }>
}

const emptyPromotionSummary = (): PromotionSummary => ({
  promoted: 0,
  held: 0,
  terminalSeries: 0,
  alreadyPlaced: 0,
  decisions: [],
})

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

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

    const promotion = emptyPromotionSummary()
    if (currentActive && currentActive.id !== id && options.closeActiveYear) {
      await tx.select({ id: schoolClasses.id }).from(schoolClasses)
        .where(and(eq(schoolClasses.schoolId, schoolId), inArray(schoolClasses.academicYearId, [currentActive.id, id])))
        .orderBy(asc(schoolClasses.id)).for('update')
      const [schoolRules, periods, sourceClasses] = await Promise.all([
        tx.select({ minPassingGrade: schools.minPassingGrade, minAttendancePercentage: schools.minAttendancePercentage })
          .from(schools).where(eq(schools.id, schoolId)).limit(1),
        tx.select({ id: academicPeriods.id, order: academicPeriods.order }).from(academicPeriods)
          .where(and(eq(academicPeriods.schoolId, schoolId), eq(academicPeriods.academicYearId, currentActive.id)))
          .orderBy(academicPeriods.order),
        tx.select({ id: schoolClasses.id, name: schoolClasses.name, shift: schoolClasses.shift, serieId: schoolClasses.serieId })
          .from(schoolClasses).where(and(eq(schoolClasses.schoolId, schoolId), eq(schoolClasses.academicYearId, currentActive.id))),
      ])
      const rules = schoolRules[0]
      if (periods.length === 0) promotion.blockedReason = 'source_year_has_no_academic_periods'
      else if (sourceClasses.length === 0) promotion.blockedReason = 'source_year_has_no_classes'
      else if (rules) {
        const sourceClassIds = sourceClasses.map((item) => item.id)
        const [enrollments, curriculum, gradeRows, gradeConfigs, attendanceRows, destinationClasses, destinationEnrollments, allSeries] = await Promise.all([
          tx.select({ classId: classStudents.classId, studentId: classStudents.studentId, studentName: students.name, enrollmentStatus: students.enrollmentStatus })
            .from(classStudents).innerJoin(students, eq(classStudents.studentId, students.id))
            .where(and(eq(students.schoolId, schoolId), inArray(classStudents.classId, sourceClassIds))),
          tx.select({ classId: timetableSlots.classId, subjectId: timetableSlots.subjectId })
            .from(timetableSlots).where(and(eq(timetableSlots.schoolId, schoolId), inArray(timetableSlots.classId, sourceClassIds))),
          tx.select({ classId: grades.classId, studentId: grades.studentId, subjectId: grades.subjectId,
            periodId: grades.academicPeriodId, value: grades.value, assessmentId: grades.assessmentId,
            weight: assessments.weight })
            .from(grades).leftJoin(assessments, eq(grades.assessmentId, assessments.id))
            .where(and(eq(grades.schoolId, schoolId), inArray(grades.classId, sourceClassIds),
              inArray(grades.academicPeriodId, periods.map((item) => item.id)))),
          tx.select({ classId: periodGradeConfigs.classId, subjectId: periodGradeConfigs.subjectId,
            periodId: periodGradeConfigs.academicPeriodId, method: periodGradeConfigs.calculationMethod })
            .from(periodGradeConfigs).where(and(eq(periodGradeConfigs.schoolId, schoolId),
              inArray(periodGradeConfigs.classId, sourceClassIds),
              inArray(periodGradeConfigs.academicPeriodId, periods.map((item) => item.id)))),
          tx.select({ classId: attendances.classId, studentId: attendances.studentId, present: attendances.present })
            .from(attendances).where(and(eq(attendances.schoolId, schoolId), inArray(attendances.classId, sourceClassIds))),
          tx.select({ id: schoolClasses.id, name: schoolClasses.name, shift: schoolClasses.shift,
            serieId: schoolClasses.serieId, maxStudents: schoolClasses.maxStudents })
            .from(schoolClasses).where(and(eq(schoolClasses.schoolId, schoolId), eq(schoolClasses.academicYearId, id))),
          tx.select({ classId: classStudents.classId, total: count() })
            .from(classStudents).innerJoin(schoolClasses, eq(classStudents.classId, schoolClasses.id))
            .where(and(eq(schoolClasses.schoolId, schoolId), eq(schoolClasses.academicYearId, id)))
            .groupBy(classStudents.classId),
          tx.select({ id: series.id, educationLevelId: series.educationLevelId, order: series.order })
            .from(series).where(eq(series.schoolId, schoolId)),
        ])
        const curriculumByClass = new Map<string, Set<string>>()
        for (const row of curriculum) {
          const subjectIds = curriculumByClass.get(row.classId) ?? new Set<string>()
          subjectIds.add(row.subjectId)
          curriculumByClass.set(row.classId, subjectIds)
        }
        const gradesByKey = new Map<string, typeof gradeRows>()
        for (const row of gradeRows) {
          const key = `${row.classId}:${row.studentId}:${row.subjectId}:${row.periodId}`
          gradesByKey.set(key, [...(gradesByKey.get(key) ?? []), row])
        }
        const methodByKey = new Map(gradeConfigs.map((row) => [
          `${row.classId}:${row.subjectId}:${row.periodId}`,
          row.method,
        ]))
        const attendanceByStudent = new Map<string, { present: number; total: number }>()
        for (const row of attendanceRows) {
          const key = `${row.classId}:${row.studentId}`
          const current = attendanceByStudent.get(key) ?? { present: 0, total: 0 }
          current.total += 1
          if (row.present) current.present += 1
          attendanceByStudent.set(key, current)
        }
        const seriesById = new Map(allSeries.map((item) => [item.id, item]))
        const seatCounts = new Map(destinationClasses.map((item) => [item.id, 0]))
        for (const row of destinationEnrollments) seatCounts.set(row.classId, row.total)
        const processed = new Set<string>()
        const sourceLinkCounts = new Map<string, number>()
        for (const enrollment of enrollments) {
          sourceLinkCounts.set(enrollment.studentId, (sourceLinkCounts.get(enrollment.studentId) ?? 0) + 1)
        }

        for (const enrollment of enrollments) {
          const sourceClass = sourceClasses.find((item) => item.id === enrollment.classId)
          if (!sourceClass) continue
          if (processed.has(enrollment.studentId)) continue
          if ((sourceLinkCounts.get(enrollment.studentId) ?? 0) > 1) {
            processed.add(enrollment.studentId)
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'multiple_source_classes' })
            continue
          }
          processed.add(enrollment.studentId)
          if (enrollment.enrollmentStatus !== 'active') {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'student_not_active' })
            continue
          }

          const subjectIds = [...(curriculumByClass.get(sourceClass.id) ?? [])]
          if (subjectIds.length === 0) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'class_curriculum_not_configured' })
            continue
          }

          const subjectAverages: number[] = []
          let missingGrade = false
          for (const subjectId of subjectIds) {
            const periodAverages: number[] = []
            for (const period of periods) {
              const rows = gradesByKey.get(`${sourceClass.id}:${enrollment.studentId}:${subjectId}:${period.id}`) ?? []
              if (rows.length === 0) {
                missingGrade = true
                break
              }
              const useWeights = methodByKey.get(`${sourceClass.id}:${subjectId}:${period.id}`) === 'weighted'
              const weightedRows = rows.map((row) => ({ value: Number(row.value), weight: Number(row.weight ?? 1) }))
              const periodAverage = useWeights
                ? weightedRows.reduce((sum, row) => sum + row.value * row.weight, 0) /
                  weightedRows.reduce((sum, row) => sum + row.weight, 0)
                : average(weightedRows.map((row) => row.value))
              if (periodAverage === null || !Number.isFinite(periodAverage)) {
                missingGrade = true
                break
              }
              periodAverages.push(periodAverage)
            }
            if (missingGrade) break
            const subjectAverage = average(periodAverages)
            if (subjectAverage === null) missingGrade = true
            else subjectAverages.push(subjectAverage)
          }
          if (missingGrade) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'incomplete_period_grades' })
            continue
          }
          const attendance = attendanceByStudent.get(`${sourceClass.id}:${enrollment.studentId}`)
          if (!attendance || attendance.total === 0 || attendance.present * 100 < rules.minAttendancePercentage * attendance.total) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: attendance?.total ? 'attendance_below_minimum' : 'attendance_not_recorded' })
            continue
          }
          if (subjectAverages.some((value) => value < rules.minPassingGrade)) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'one_or_more_subjects_below_passing_grade' })
            continue
          }

          const currentSeries = sourceClass.serieId ? seriesById.get(sourceClass.serieId) : undefined
          if (!currentSeries) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'source_series_missing' })
            continue
          }
          const nextSeriesCandidates = allSeries
            .filter((item) => item.educationLevelId === currentSeries.educationLevelId && item.order > currentSeries.order)
            .sort((left, right) => left.order - right.order)
          const nextSeries = nextSeriesCandidates[0]
          if (nextSeries && nextSeriesCandidates[1]?.order === nextSeries.order) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'ambiguous_series_progression' })
            continue
          }
          if (!nextSeries) {
            promotion.terminalSeries += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'terminal', reason: 'approved_at_terminal_series_requires_manual_completion' })
            continue
          }
          const target = findPromotionDestination(destinationClasses, seatCounts, nextSeries.id, sourceClass.shift)
          if (!target) {
            promotion.held += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'held', reason: 'no_capacity_in_next_series' })
            continue
          }
          const [alreadyLinked] = await tx.select({ id: classStudents.id }).from(classStudents)
            .where(and(eq(classStudents.classId, target.id), eq(classStudents.studentId, enrollment.studentId))).limit(1)
          if (!alreadyLinked) {
            await tx.insert(classStudents).values({ classId: target.id, studentId: enrollment.studentId })
            seatCounts.set(target.id, (seatCounts.get(target.id) ?? 0) + 1)
            promotion.promoted += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'promoted', reason: 'approved_and_attendance_met', targetClassId: target.id })
          } else {
            promotion.alreadyPlaced += 1
            promotion.decisions.push({ studentId: enrollment.studentId, studentName: enrollment.studentName, outcome: 'already_placed', reason: 'already_in_destination_class', targetClassId: target.id })
          }
        }
      } else promotion.blockedReason = 'school_promotion_rules_unavailable'
    }

    const [year] = await tx
      .select(baseSelect)
      .from(academicYears)
      .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
      .limit(1)

    return { year, copiedClasses, promotion }
  })
}

export async function deleteAcademicYearRepository(schoolId: string, id: string) {
  await db
    .delete(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, id)))
}
