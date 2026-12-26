import {
  pgTable,
  uuid,
  text,
  timestamp,
  date,
  boolean,
  real,
  integer,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { schools } from './schools'
import { students } from './students'

export const biometricConsents = pgTable(
  'biometric_consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('granted'),
    guardianName: text('guardian_name').notNull(),
    guardianRelation: text('guardian_relation').notNull(),
    verificationMethod: text('verification_method').notNull(),
    documentRef: text('document_ref').notNull(),
    termsVersion: text('terms_version').notNull().default('v1.0'),
    grantedAt: timestamp('granted_at').notNull().defaultNow(),
    revokedAt: timestamp('revoked_at'),
    createdByUserId: text('created_by_user_id').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    studentIdx: index('biometric_consents_student_idx').on(table.schoolId, table.studentId),
    activeUnique: uniqueIndex('biometric_consents_active_unique')
      .on(table.schoolId, table.studentId)
      .where(sql`${table.status} = 'granted'`),
    statusCheck: check('biometric_consents_status_check', sql`${table.status} IN ('granted', 'revoked')`),
  }),
)

export const facialEnrollments = pgTable(
  'facial_enrollments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('not_enrolled'),
    ageGroup: text('age_group').notNull().default('child'),
    templateCount: integer('template_count').notNull().default(0),
    engine: text('engine'),
    modelVersion: text('model_version'),
    providerPersonId: text('provider_person_id'),
    lastEnrolledAt: timestamp('last_enrolled_at'),
    lastSyncedAt: timestamp('last_synced_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    studentUnique: uniqueIndex('facial_enrollments_school_student_unique').on(
      table.schoolId,
      table.studentId,
    ),
    statusCheck: check(
      'facial_enrollments_status_check',
      sql`${table.status} IN ('not_enrolled', 'capture_requested', 'active', 'failed', 'revoked')`,
    ),
    ageGroupCheck: check(
      'facial_enrollments_age_group_check',
      sql`${table.ageGroup} IN ('child', 'teen', 'adult')`,
    ),
  }),
)

export const facialDevices = pgTable(
  'facial_devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id),
    name: text('name').notNull(),
    location: text('location'),
    tokenHash: text('token_hash').notNull().unique(),
    status: text('status').notNull().default('active'),
    lastSeenAt: timestamp('last_seen_at'),
    appVersion: text('app_version'),
    modelVersion: text('model_version'),
    pendingEvents: integer('pending_events').notNull().default(0),
    createdByUserId: text('created_by_user_id'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    schoolIdx: index('facial_devices_school_idx').on(table.schoolId),
    statusCheck: check('facial_devices_status_check', sql`${table.status} IN ('active', 'revoked')`),
  }),
)

export const facialCheckins = pgTable(
  'facial_checkins',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => facialDevices.id),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    providerEventId: text('provider_event_id').notNull(),
    occurredAt: timestamp('occurred_at').notNull().defaultNow(),
    localDate: date('local_date').notNull(),
    distance: real('distance'),
    margin: real('margin'),
    attendanceApplied: boolean('attendance_applied').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    eventUnique: uniqueIndex('facial_checkins_school_event_unique').on(
      table.schoolId,
      table.providerEventId,
    ),
    dateIdx: index('facial_checkins_school_date_idx').on(table.schoolId, table.localDate),
    studentDateUnique: uniqueIndex('facial_checkins_school_student_date_unique').on(
      table.schoolId,
      table.studentId,
      table.localDate,
    ),
  }),
)

export type BiometricConsent = typeof biometricConsents.$inferSelect
export type FacialEnrollment = typeof facialEnrollments.$inferSelect
export type FacialDevice = typeof facialDevices.$inferSelect
export type FacialCheckin = typeof facialCheckins.$inferSelect
export type FacialAttendanceMode = 'checkin_only' | 'suggest' | 'auto_present'
export type FacialEnrollmentStatus = 'not_enrolled' | 'capture_requested' | 'active' | 'failed' | 'revoked'
