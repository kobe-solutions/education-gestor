import { pgTable, uuid, text, timestamp, boolean, real, integer, check } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const schools = pgTable('schools', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('gestor'),
  director: text('director'),
  coordinator: text('coordinator'),
  phone: text('phone'),
  address: text('address'),
  logoUrl: text('logo_url'),
  showFinancial: boolean('show_financial').notNull().default(true),
  minPassingGrade: real('min_passing_grade').notNull().default(6),
  minAttendancePercentage: integer('min_attendance_percentage').notNull().default(75),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
  facialRecognitionEnabled: boolean('facial_recognition_enabled').notNull().default(false),
  facialAttendanceMode: text('facial_attendance_mode').notNull().default('auto_present'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
}, (table) => ({
  facialAttendanceModeCheck: check(
    'schools_facial_attendance_mode_check',
    sql`${table.facialAttendanceMode} IN ('checkin_only', 'suggest', 'auto_present')`,
  ),
}))
