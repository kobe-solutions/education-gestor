import { index, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { exams } from './exams'
import { schoolClasses } from './schoolClasses'
import { schools } from './schools'

export const examClasses = pgTable(
  'exam_classes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    examId: uuid('exam_id').notNull().references(() => exams.id, { onDelete: 'cascade' }),
    // Sem cascata: excluir a turma não pode apagar resultados
    classId: uuid('class_id').notNull().references(() => schoolClasses.id),
  },
  (table) => ({
    uniqueExamClass: uniqueIndex('exam_classes_unique').on(table.examId, table.classId),
    classIdx: index('exam_classes_class_idx').on(table.classId),
  }),
)
