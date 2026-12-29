import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { exams } from './exams'
import { schoolClasses } from './schoolClasses'
import { schools } from './schools'
import { students } from './students'

export const examParticipations = pgTable(
  'exam_participations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    examId: uuid('exam_id').notNull().references(() => exams.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
    // Turma do aluno na data da prova; não acompanha mudanças de matrícula
    classId: uuid('class_id').notNull().references(() => schoolClasses.id),
    status: text('status').$type<'present' | 'absent'>().notNull(),
  },
  (table) => ({
    uniqueExamStudent: uniqueIndex('exam_participations_unique').on(table.examId, table.studentId),
    studentIdx: index('exam_participations_student_idx').on(table.studentId),
    classIdx: index('exam_participations_class_idx').on(table.classId),
  }),
)
