import { z } from 'zod'

const questionImageUrl = z.string().url('URL de imagem inválida').max(2048)

const examKind = z.enum(['mock_exam', 'activity'])
const percentage = z.number().int().min(1).max(100)

const examQuestionSchema = z
  .object({
    /** Presente ao editar uma questão que já está na prova */
    id: z.string().uuid().optional(),
    topicId: z.string().uuid('Assunto inválido'),
    alternativeCount: z.number().int().min(2).max(5),
    correctIndex: z.number().int().min(0),
    questionId: z.string().uuid().nullable().default(null),
    // Texto das questões avulsas; o das questões do banco é copiado de lá.
    statement: z.string().trim().min(3, 'Informe o enunciado').max(8000).nullable().default(null),
    statementImages: z.array(questionImageUrl).max(8).nullable().default(null),
    alternatives: z.array(z.string().trim().min(1, 'Preencha a alternativa').max(1000)).min(2).max(5).nullable().default(null),
    alternativeImages: z.array(questionImageUrl.nullable()).nullable().default(null),
    explanation: z.string().trim().max(4000).nullable().default(null).transform((value) => value || null),
    // Avaliações antigas podem ficar sem dificuldade; o banco é que a exige.
    difficulty: z.enum(['easy', 'medium', 'hard']).nullable().default(null),
  })
  .refine((data) => data.correctIndex < data.alternativeCount, {
    message: 'Marque a alternativa correta',
    path: ['correctIndex'],
  })
  .refine((data) => (data.statement === null) === (data.alternatives === null), {
    message: 'Informe o enunciado e as alternativas',
    path: ['statement'],
  })
  .refine((data) => !data.explanation || data.statement !== null, {
    message: 'A resolução precisa de um enunciado',
    path: ['explanation'],
  })
  .refine((data) => !data.alternatives || data.alternatives.length === data.alternativeCount, {
    message: 'O número de alternativas não confere',
    path: ['alternatives'],
  })

function isUnique(values: (string | null | undefined)[]) {
  const filled = values.filter(Boolean)
  return new Set(filled).size === filled.length
}

export const saveExamSchema = z
  .object({
    kind: examKind,
    title: z.string().trim().min(2, 'Informe o título').max(160),
    subjectId: z.string().uuid('Disciplina inválida'),
    serieId: z.string().uuid('Série inválida').nullable().default(null),
    date: z.string().date('Data inválida'),
    criticalMin: percentage.default(25),
    intermediateMin: percentage.default(50),
    adequateMin: percentage.default(75),
    classIds: z.array(z.string().uuid()).min(1, 'Escolha ao menos uma turma').max(50),
    /** A posição na lista define o número da questão */
    questions: z.array(examQuestionSchema).min(1, 'Inclua ao menos uma questão').max(100),
  })
  .refine((data) => data.criticalMin < data.intermediateMin && data.intermediateMin < data.adequateMin, {
    message: 'As faixas de nível devem ser crescentes',
    path: ['adequateMin'],
  })
  .refine((data) => isUnique(data.classIds), { message: 'Turma repetida', path: ['classIds'] })
  .refine((data) => isUnique(data.questions.map((question) => question.id)), { message: 'Questão repetida', path: ['questions'] })

const examAnswerSchema = z
  .object({
    examQuestionId: z.string().uuid(),
    status: z.enum(['answered', 'blank', 'invalid']),
    selectedIndex: z.number().int().min(0).max(4).nullable().default(null),
  })
  .refine((data) => (data.status === 'answered') === (data.selectedIndex !== null), {
    message: 'Informe a letra marcada',
    path: ['selectedIndex'],
  })

export const saveExamAnswersSchema = z.object({
  students: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        /** `pending` apaga o lançamento do aluno */
        status: z.enum(['present', 'absent', 'pending']),
        answers: z.array(examAnswerSchema).max(100).default([]),
      }).refine((data) => isUnique(data.answers.map((answer) => answer.examQuestionId)), {
        message: 'Resposta repetida',
        path: ['answers'],
      }),
    )
    .min(1)
    .max(200)
    .refine((students) => isUnique(students.map((student) => student.studentId)), { message: 'Aluno repetido' }),
})

export const addToBankSchema = z.object({
  examQuestionIds: z.array(z.string().uuid()).min(1, 'Escolha ao menos uma questão').max(100)
    .refine(isUnique, { message: 'Questão repetida' }),
  shared: z.boolean().default(false),
})

export const examParamsSchema = z.object({ id: z.string().uuid('Prova inválida') })
export const examClassParamsSchema = examParamsSchema.extend({ classId: z.string().uuid('Turma inválida') })
export const examStudentParamsSchema = z.object({ studentId: z.string().uuid('Aluno inválido') })
export const examResultsQuerySchema = z.object({ classId: z.string().uuid().optional() })

export const studentExamsQuerySchema = z.object({ examId: z.string().uuid().optional() })

export const compareExamsQuerySchema = z.object({
  classId: z.string().uuid('Turma inválida'),
  examIds: z.preprocess((value) => {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean)
    return value
  }, z.array(z.string().uuid('Prova inválida')).min(2, 'Escolha ao menos dois simulados').max(10, 'Escolha até dez simulados')),
})

export const listExamsQuerySchema = z.object({
  kind: examKind.optional(),
  /** Só avaliações com lançamento em turma que a pessoa pode ver */
  hasResults: z.literal('true').optional(),
  subjectId: z.string().uuid().optional(),
  serieId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type SaveExamInput = z.infer<typeof saveExamSchema>
export type SaveExamQuestionInput = SaveExamInput['questions'][number]
export type AddToBankInput = z.infer<typeof addToBankSchema>
export type SaveExamAnswersInput = z.infer<typeof saveExamAnswersSchema>
export type ListExamsQuery = z.infer<typeof listExamsQuerySchema>
export type CompareExamsQuery = z.infer<typeof compareExamsQuerySchema>
