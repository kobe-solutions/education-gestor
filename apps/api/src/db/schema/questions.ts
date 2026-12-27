import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { schools } from './schools'
import { teachers } from './teachers'
import { topics } from './topics'

export const questions = pgTable(
  'questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    topicId: uuid('topic_id').notNull().references(() => topics.id),
    authorId: uuid('author_id').notNull().references(() => teachers.id),
    statement: text('statement').notNull(),
    statementImages: jsonb('statement_images').$type<string[]>().notNull().default([]),
    alternatives: jsonb('alternatives').$type<string[]>().notNull(),
    alternativeImages: jsonb('alternative_images').$type<(string | null)[]>().notNull().default([]),
    // Posição da alternativa correta em `alternatives` (0 = A)
    correctIndex: integer('correct_index').notNull(),
    explanation: text('explanation'),
    // Nulo = não informada
    difficulty: text('difficulty').$type<'easy' | 'medium' | 'hard'>(),
    shared: boolean('shared').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => ({
    schoolAuthorIdx: index('questions_school_author_idx').on(table.schoolId, table.authorId),
    topicIdx: index('questions_topic_idx').on(table.topicId),
  }),
)
