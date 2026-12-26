import { index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { examParticipations } from './examParticipations'
import { examQuestions } from './examQuestions'
import { schools } from './schools'

export const examAnswers = pgTable(
  'exam_answers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    participationId: uuid('participation_id').notNull().references(() => examParticipations.id, { onDelete: 'cascade' }),
    examQuestionId: uuid('exam_question_id').notNull().references(() => examQuestions.id, { onDelete: 'cascade' }),
    status: text('status').$type<'answered' | 'blank' | 'invalid'>().notNull(),
    // Preenchido apenas quando `status` é `answered`
    selectedIndex: integer('selected_index'),
  },
  (table) => ({
    uniqueAnswer: uniqueIndex('exam_answers_unique').on(table.participationId, table.examQuestionId),
    questionIdx: index('exam_answers_question_idx').on(table.examQuestionId),
  }),
)
