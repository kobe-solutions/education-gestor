import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { students } from './students'

export const studentOccurrences = pgTable('student_occurrences', {
  id: uuid('id').primaryKey().defaultRandom(),
  schoolId: uuid('school_id').notNull().references(() => schools.id),
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  issuedAt: timestamp('issued_at').notNull().defaultNow(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
