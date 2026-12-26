import { date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { series } from './series'
import { subjects } from './subjects'
import { teachers } from './teachers'

export const exams = pgTable(
  'exams',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    // mock_exam = simulado, activity = atividade
    kind: text('kind').$type<'mock_exam' | 'activity'>().notNull().default('mock_exam'),
    title: text('title').notNull(),
    subjectId: uuid('subject_id').notNull().references(() => subjects.id),
    serieId: uuid('serie_id').references(() => series.id, { onDelete: 'set null' }),
    date: date('date').notNull(),
    // Nulo quando a prova é criada pelo gestor
    authorId: uuid('author_id').references(() => teachers.id),
    // Percentual mínimo de acertos de cada nível
    criticalMin: integer('critical_min').notNull().default(25),
    intermediateMin: integer('intermediate_min').notNull().default(50),
    adequateMin: integer('adequate_min').notNull().default(75),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    schoolDateIdx: index('exams_school_date_idx').on(table.schoolId, table.date),
  }),
)
