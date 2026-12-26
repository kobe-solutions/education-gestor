import { pgTable, text, timestamp, uuid, uniqueIndex } from 'drizzle-orm/pg-core'
import { students } from './students'

export const guardianAccounts = pgTable('guardian_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone'),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('guardian'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const guardianAccountStudents = pgTable(
  'guardian_account_students',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    guardianAccountId: uuid('guardian_account_id')
      .notNull()
      .references(() => guardianAccounts.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    guardianStudentUnique: uniqueIndex('guardian_account_students_unique').on(
      table.guardianAccountId,
      table.studentId,
    ),
  }),
)
