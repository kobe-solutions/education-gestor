import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { students } from './students'

export const warningSeverityEnum = pgEnum('warning_severity', ['leve', 'suspensao', 'expulsao'])

export const studentWarnings = pgTable('student_warnings', {
  id: uuid('id').primaryKey().defaultRandom(),
  schoolId: uuid('school_id').notNull().references(() => schools.id),
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  severity: warningSeverityEnum('severity').notNull(),
  issuedAt: timestamp('issued_at').notNull().defaultNow(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
