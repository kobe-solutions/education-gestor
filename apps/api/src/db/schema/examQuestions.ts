import { index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { exams } from './exams'
import { questions } from './questions'
import { schools } from './schools'
import { topics } from './topics'

export const examQuestions = pgTable(
  'exam_questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    examId: uuid('exam_id').notNull().references(() => exams.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    topicId: uuid('topic_id').notNull().references(() => topics.id),
    alternativeCount: integer('alternative_count').notNull(),
    // Posição da alternativa correta (0 = A)
    correctIndex: integer('correct_index').notNull(),
    // Cópia da questão do banco: editar a original não muda a prova
    questionId: uuid('question_id').references(() => questions.id, { onDelete: 'set null' }),
    statement: text('statement'),
    statementImages: jsonb('statement_images').$type<string[]>().notNull().default([]),
    alternatives: jsonb('alternatives').$type<string[]>(),
    alternativeImages: jsonb('alternative_images').$type<(string | null)[]>().notNull().default([]),
    explanation: text('explanation'),
    // Cópia da dificuldade: reclassificar no banco não muda a avaliação
    difficulty: text('difficulty').$type<'easy' | 'medium' | 'hard'>(),
  },
  (table) => ({
    uniqueExamNumber: uniqueIndex('exam_questions_number_unique').on(table.examId, table.number),
    topicIdx: index('exam_questions_topic_idx').on(table.topicId),
  }),
)
