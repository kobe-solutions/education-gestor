import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { subjects } from './subjects'

export const topics = pgTable(
  'topics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    subjectId: uuid('subject_id').notNull().references(() => subjects.id),
    code: text('code'),
    name: text('name').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    schoolSubjectIdx: index('topics_school_subject_idx').on(table.schoolId, table.subjectId),
    schoolSubjectNameUnique: uniqueIndex('topics_school_subject_name_unique')
      .on(table.schoolId, table.subjectId, sql`lower(${table.name})`),
    schoolSubjectCodeUnique: uniqueIndex('topics_school_subject_code_unique')
      .on(table.schoolId, table.subjectId, sql`lower(${table.code})`)
      .where(sql`${table.code} is not null`),
  }),
)
