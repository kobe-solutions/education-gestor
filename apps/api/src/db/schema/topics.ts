import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { series } from './series'
import { subjects } from './subjects'

export const topics = pgTable(
  'topics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    subjectId: uuid('subject_id').notNull().references(() => subjects.id),
    serieId: uuid('serie_id').references(() => series.id, { onDelete: 'set null' }),
    code: text('code'),
    name: text('name').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    schoolSubjectIdx: index('topics_school_subject_idx').on(table.schoolId, table.subjectId),
  }),
)
