import { and, asc, count, desc, eq, isNull, sql, inArray } from 'drizzle-orm'
import { db } from '../../db'
import {
  attendances,
  biometricConsents,
  classStudents,
  facialCheckins,
  facialDevices,
  facialEnrollments,
  guardians,
  schoolClasses,
  timetableSlots,
  schools,
  students,
} from '../../db/schema'
import type {
  BiometricConsent,
  FacialAttendanceMode,
  FacialCheckin,
  FacialDevice,
  FacialEnrollment,
} from '../../db/schema/facial'

const enrollmentFields = {
  id: facialEnrollments.id,
  schoolId: facialEnrollments.schoolId,
  studentId: facialEnrollments.studentId,
  status: facialEnrollments.status,
  ageGroup: facialEnrollments.ageGroup,
  templateCount: facialEnrollments.templateCount,
  engine: facialEnrollments.engine,
  modelVersion: facialEnrollments.modelVersion,
  providerPersonId: facialEnrollments.providerPersonId,
  lastEnrolledAt: facialEnrollments.lastEnrolledAt,
  lastSyncedAt: facialEnrollments.lastSyncedAt,
  createdAt: facialEnrollments.createdAt,
  updatedAt: facialEnrollments.updatedAt,
}

const deviceFields = {
  id: facialDevices.id,
  schoolId: facialDevices.schoolId,
  name: facialDevices.name,
  location: facialDevices.location,
  status: facialDevices.status,
  lastSeenAt: facialDevices.lastSeenAt,
  appVersion: facialDevices.appVersion,
  modelVersion: facialDevices.modelVersion,
  pendingEvents: facialDevices.pendingEvents,
  createdAt: facialDevices.createdAt,
  updatedAt: facialDevices.updatedAt,
}

export async function findFacialSettingsRepository(schoolId: string) {
  const [row] = await db
    .select({
      schoolId: schools.id,
      timezone: schools.timezone,
      facialRecognitionEnabled: schools.facialRecognitionEnabled,
      facialAttendanceMode: schools.facialAttendanceMode,
    })
    .from(schools)
    .where(and(eq(schools.id, schoolId), isNull(schools.deletedAt)))
    .limit(1)
  return row
}

export async function updateFacialSettingsRepository(
  schoolId: string,
  input: {
    timezone?: string
    facialRecognitionEnabled?: boolean
    facialAttendanceMode?: FacialAttendanceMode
  },
) {
  const [row] = await db
    .update(schools)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(schools.id, schoolId), isNull(schools.deletedAt)))
    .returning({
      schoolId: schools.id,
      timezone: schools.timezone,
      facialRecognitionEnabled: schools.facialRecognitionEnabled,
      facialAttendanceMode: schools.facialAttendanceMode,
    })
  return row
}

export async function findStudentForFacialRepository(schoolId: string, studentId: string) {
  const [row] = await db
    .select({
      id: students.id,
      schoolId: students.schoolId,
      name: students.name,
      birthDate: students.birthDate,
      motherName: students.motherName,
      fatherName: students.fatherName,
      enrollmentStatus: students.enrollmentStatus,
      enrollmentCode: students.enrollmentCode,
      deletedAt: students.deletedAt,
    })
    .from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1)
  return row
}

export async function findResponsibleGuardianForFacialRepository(studentId: string) {
  const [row] = await db
    .select({ name: guardians.name, relationship: guardians.relationship })
    .from(guardians)
    .where(and(eq(guardians.studentId, studentId), eq(guardians.isResponsible, true)))
    .limit(1)
  return row
}

export async function listFacialStudentsOverviewRepository(
  schoolId: string,
  opts: { limit?: number; offset?: number; search?: string } = {},
) {
  const limit = Math.min(Math.max(opts.limit ?? 10, 1), 100)
  const offset = Math.max(opts.offset ?? 0, 0)
  const conditions = [eq(students.schoolId, schoolId), isNull(students.deletedAt)]
  const search = opts.search?.trim()
  if (search) {
    const term = `%${search}%`
    conditions.push(sql`(${students.name} ILIKE ${term} OR ${students.enrollmentCode} ILIKE ${term})`)
  }
  const where = and(...conditions)

  const [studentRows, [countResult]] = await Promise.all([
    db
      .select({
        id: students.id,
        name: students.name,
        enrollmentCode: students.enrollmentCode,
        birthDate: students.birthDate,
        enrollmentStatus: students.enrollmentStatus,
      })
      .from(students)
      .where(where)
      .orderBy(asc(students.name))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(students).where(where),
  ])

  const studentIds = studentRows.map((row) => row.id)
  const [enrollmentRows] = studentIds.length
    ? await Promise.all([
        db
          .select({
            studentId: facialEnrollments.studentId,
            status: facialEnrollments.status,
            templateCount: facialEnrollments.templateCount,
            lastEnrolledAt: facialEnrollments.lastEnrolledAt,
          })
          .from(facialEnrollments)
          .where(
            and(
              eq(facialEnrollments.schoolId, schoolId),
              inArray(facialEnrollments.studentId, studentIds),
            ),
          ),
      ])
    : [[]]

  return {
    studentRows,
    enrollmentRows,
    total: Number(countResult?.total ?? 0),
    limit,
    offset,
  }
}

export async function findActiveConsentRepository(schoolId: string, studentId: string) {
  const [row] = await db
    .select()
    .from(biometricConsents)
    .where(
      and(
        eq(biometricConsents.schoolId, schoolId),
        eq(biometricConsents.studentId, studentId),
        eq(biometricConsents.status, 'granted'),
      ),
    )
    .limit(1)
  return row
}

export async function listConsentsRepository(schoolId: string, studentId: string) {
  return db
    .select()
    .from(biometricConsents)
    .where(
      and(eq(biometricConsents.schoolId, schoolId), eq(biometricConsents.studentId, studentId)),
    )
    .orderBy(desc(biometricConsents.createdAt))
}

export async function upsertActiveConsentRepository(input: {
  schoolId: string
  studentId: string
  guardianName: string
  guardianRelation: string
  verificationMethod: string
  documentRef: string
  termsVersion: string
  createdByUserId: string
  existingId?: string
}): Promise<BiometricConsent> {
  if (input.existingId) {
    const [updated] = await db
      .update(biometricConsents)
      .set({
        guardianName: input.guardianName,
        guardianRelation: input.guardianRelation,
        verificationMethod: input.verificationMethod,
        documentRef: input.documentRef,
        termsVersion: input.termsVersion,
        grantedAt: new Date(),
        revokedAt: null,
        createdByUserId: input.createdByUserId,
        updatedAt: new Date(),
      })
      .where(eq(biometricConsents.id, input.existingId))
      .returning()
    return updated
  }
  const [created] = await db
    .insert(biometricConsents)
    .values({
      schoolId: input.schoolId,
      studentId: input.studentId,
      status: 'granted',
      guardianName: input.guardianName,
      guardianRelation: input.guardianRelation,
      verificationMethod: input.verificationMethod,
      documentRef: input.documentRef,
      termsVersion: input.termsVersion,
      createdByUserId: input.createdByUserId,
    })
    .returning()
  return created
}

export async function revokeActiveConsentRepository(schoolId: string, studentId: string) {
  const [updated] = await db
    .update(biometricConsents)
    .set({ status: 'revoked', revokedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(biometricConsents.schoolId, schoolId),
        eq(biometricConsents.studentId, studentId),
        eq(biometricConsents.status, 'granted'),
      ),
    )
    .returning()
  return updated
}

export async function findEnrollmentRepository(schoolId: string, studentId: string) {
  const [row] = await db
    .select(enrollmentFields)
    .from(facialEnrollments)
    .where(
      and(eq(facialEnrollments.schoolId, schoolId), eq(facialEnrollments.studentId, studentId)),
    )
    .limit(1)
  return row as FacialEnrollment | undefined
}

export async function upsertEnrollmentRepository(input: {
  schoolId: string
  studentId: string
  status: FacialEnrollment['status']
  ageGroup: FacialEnrollment['ageGroup']
  templateCount?: number
  engine?: string | null
  modelVersion?: string | null
  providerPersonId?: string | null
  lastEnrolledAt?: Date | null
  lastSyncedAt?: Date | null
}) {
  const now = new Date()
  const [row] = await db
    .insert(facialEnrollments)
    .values({
      schoolId: input.schoolId,
      studentId: input.studentId,
      status: input.status,
      ageGroup: input.ageGroup,
      templateCount: input.templateCount ?? 0,
      engine: input.engine ?? null,
      modelVersion: input.modelVersion ?? null,
      providerPersonId: input.providerPersonId ?? null,
      lastEnrolledAt: input.lastEnrolledAt ?? null,
      lastSyncedAt: input.lastSyncedAt ?? now,
    })
    .onConflictDoUpdate({
      target: [facialEnrollments.schoolId, facialEnrollments.studentId],
      set: {
        status: input.status,
        ageGroup: input.ageGroup,
        ...(input.templateCount !== undefined ? { templateCount: input.templateCount } : {}),
        ...(input.engine !== undefined ? { engine: input.engine } : {}),
        ...(input.modelVersion !== undefined ? { modelVersion: input.modelVersion } : {}),
        ...(input.providerPersonId !== undefined
          ? { providerPersonId: input.providerPersonId }
          : {}),
        ...(input.lastEnrolledAt !== undefined ? { lastEnrolledAt: input.lastEnrolledAt } : {}),
        lastSyncedAt: input.lastSyncedAt ?? now,
        updatedAt: now,
      },
    })
    .returning(enrollmentFields)
  return row as FacialEnrollment
}

export async function listDevicesRepository(schoolId: string) {
  return db
    .select(deviceFields)
    .from(facialDevices)
    .where(eq(facialDevices.schoolId, schoolId))
    .orderBy(facialDevices.createdAt)
}

export async function findDeviceByIdRepository(schoolId: string, deviceId: string) {
  const [row] = await db
    .select(deviceFields)
    .from(facialDevices)
    .where(and(eq(facialDevices.id, deviceId), eq(facialDevices.schoolId, schoolId)))
    .limit(1)
  return row
}

export async function findDeviceByTokenHashRepository(tokenHash: string) {
  const [row] = await db
    .select({
      id: facialDevices.id,
      schoolId: facialDevices.schoolId,
      name: facialDevices.name,
      status: facialDevices.status,
      lastSeenAt: facialDevices.lastSeenAt,
    })
    .from(facialDevices)
    .where(eq(facialDevices.tokenHash, tokenHash))
    .limit(1)
  return row
}

export async function createDeviceRepository(input: {
  schoolId: string
  name: string
  location?: string | null
  tokenHash: string
  createdByUserId: string
}) {
  const [row] = await db
    .insert(facialDevices)
    .values({
      schoolId: input.schoolId,
      name: input.name.trim(),
      location: input.location?.trim() || null,
      tokenHash: input.tokenHash,
      createdByUserId: input.createdByUserId,
    })
    .returning(deviceFields)
  return row
}

export async function rotateDeviceTokenRepository(deviceId: string, tokenHash: string) {
  const [row] = await db
    .update(facialDevices)
    .set({ tokenHash, updatedAt: new Date() })
    .where(eq(facialDevices.id, deviceId))
    .returning(deviceFields)
  return row
}

export async function revokeDeviceRepository(schoolId: string, deviceId: string) {
  const [row] = await db
    .update(facialDevices)
    .set({ status: 'revoked', updatedAt: new Date() })
    .where(and(eq(facialDevices.id, deviceId), eq(facialDevices.schoolId, schoolId)))
    .returning(deviceFields)
  return row
}

export async function touchDeviceRepository(deviceId: string) {
  await db
    .update(facialDevices)
    .set({ lastSeenAt: new Date() })
    .where(eq(facialDevices.id, deviceId))
}

export async function findCheckinByEventRepository(schoolId: string, providerEventId: string) {
  const [row] = await db
    .select()
    .from(facialCheckins)
    .where(
      and(
        eq(facialCheckins.schoolId, schoolId),
        eq(facialCheckins.providerEventId, providerEventId),
      ),
    )
    .limit(1)
  return row as FacialCheckin | undefined
}

export async function findStudentDateCheckinRepository(
  schoolId: string,
  studentId: string,
  localDate: string,
) {
  const [row] = await db
    .select()
    .from(facialCheckins)
    .where(
      and(
        eq(facialCheckins.schoolId, schoolId),
        eq(facialCheckins.studentId, studentId),
        eq(facialCheckins.localDate, localDate),
      ),
    )
    .limit(1)
  return row as FacialCheckin | undefined
}

export async function createCheckinRepository(input: {
  schoolId: string
  deviceId: string
  studentId: string
  providerEventId: string
  occurredAt: Date
  localDate: string
  distance?: number | null
  margin?: number | null
}) {
  const [row] = await db
    .insert(facialCheckins)
    .values({
      schoolId: input.schoolId,
      deviceId: input.deviceId,
      studentId: input.studentId,
      providerEventId: input.providerEventId,
      occurredAt: input.occurredAt,
      localDate: input.localDate,
      distance: input.distance ?? null,
      margin: input.margin ?? null,
    })
    .onConflictDoNothing()
    .returning()
  return row as FacialCheckin | undefined
}

export async function markCheckinAttendanceAppliedRepository(
  schoolId: string,
  checkinId: string,
  attendanceApplied: boolean,
) {
  const [row] = await db
    .update(facialCheckins)
    .set({ attendanceApplied })
    .where(and(eq(facialCheckins.schoolId, schoolId), eq(facialCheckins.id, checkinId)))
    .returning()
  return row as FacialCheckin | undefined
}

export async function findStudentClassForFacialRepository(
  schoolId: string,
  studentId: string,
) {
  const [row] = await db
    .select({
      classId: schoolClasses.id,
      className: schoolClasses.name,
    })
    .from(classStudents)
    .innerJoin(schoolClasses, eq(classStudents.classId, schoolClasses.id))
    .where(and(eq(schoolClasses.schoolId, schoolId), eq(classStudents.studentId, studentId)))
    .orderBy(asc(schoolClasses.name))
    .limit(1)
  return row
}

export async function upsertFacialAttendancePresentRepository(input: {
  schoolId: string
  classId: string
  studentId: string
  date: string
}) {
  const [row] = await db
    .insert(attendances)
    .values({
      schoolId: input.schoolId,
      classId: input.classId,
      studentId: input.studentId,
      date: input.date,
      present: true,
    })
    .onConflictDoUpdate({
      target: [
        attendances.schoolId,
        attendances.classId,
        attendances.studentId,
        attendances.date,
      ],
      set: { present: true },
    })
    .returning()
  return row
}

export async function listCheckinsRepository(
  schoolId: string,
  filters: { date?: string; studentId?: string; classId?: string; limit?: number; teacherId?: string; includeTechnical?: boolean } = {},
) {
  const conditions = [eq(facialCheckins.schoolId, schoolId)]
  if (filters.date) conditions.push(eq(facialCheckins.localDate, filters.date))
  if (filters.studentId) conditions.push(eq(facialCheckins.studentId, filters.studentId))
  if (filters.teacherId) {
    const teacherClassIds = db.select({ classId: timetableSlots.classId }).from(timetableSlots)
      .where(and(eq(timetableSlots.schoolId, schoolId), eq(timetableSlots.teacherId, filters.teacherId)))
    conditions.push(inArray(facialCheckins.studentId, db.select({ studentId: classStudents.studentId }).from(classStudents).where(inArray(classStudents.classId, teacherClassIds))))
  }
  if (filters.classId) {
    conditions.push(
      inArray(
        facialCheckins.studentId,
        db
          .select({ studentId: classStudents.studentId })
          .from(classStudents)
          .where(eq(classStudents.classId, filters.classId)),
      ),
    )
  }
  const rows = await db
    .select({
      id: facialCheckins.id,
      schoolId: facialCheckins.schoolId,
      deviceId: facialCheckins.deviceId,
      deviceName: facialDevices.name,
      studentId: facialCheckins.studentId,
      studentName: students.name,
      providerEventId: facialCheckins.providerEventId,
      occurredAt: facialCheckins.occurredAt,
      localDate: facialCheckins.localDate,
      ...(filters.includeTechnical ? { distance: facialCheckins.distance, margin: facialCheckins.margin } : {}),
      attendanceApplied: facialCheckins.attendanceApplied,
      createdAt: facialCheckins.createdAt,
    })
    .from(facialCheckins)
    .leftJoin(facialDevices, eq(facialCheckins.deviceId, facialDevices.id))
    .leftJoin(students, eq(facialCheckins.studentId, students.id))
    .where(and(...conditions))
    .orderBy(desc(facialCheckins.occurredAt))
    .limit(Math.min(filters.limit ?? 200, 500))
  return rows
}

export async function countActiveFacialEnrollmentsRepository(schoolId: string) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(facialEnrollments)
    .where(
      and(eq(facialEnrollments.schoolId, schoolId), eq(facialEnrollments.status, 'active')),
    )
  return row?.count ?? 0
}
