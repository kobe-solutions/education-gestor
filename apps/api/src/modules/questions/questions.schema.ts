import { z } from 'zod'

export const createTopicSchema = z.object({
  subjectId: z.string().uuid('Disciplina inválida'),
  serieId: z.string().uuid('Série inválida').nullable().optional(),
  code: z.string().trim().max(20).nullable().optional(),
  name: z.string().trim().min(2, 'Informe o assunto').max(160),
})

export const listTopicsQuerySchema = z.object({
  subjectId: z.string().uuid().optional(),
})

export const questionParamsSchema = z.object({ id: z.string().uuid('Questão inválida') })

const questionImageUrl = z.string().url('URL de imagem inválida').max(2048)
const MAX_STATEMENT_IMAGES = 8

export const saveQuestionSchema = z
  .object({
    topicId: z.string().uuid('Assunto inválido'),
    statement: z.string().trim().min(3, 'Informe o enunciado').max(8000),
    statementImages: z.array(questionImageUrl).max(MAX_STATEMENT_IMAGES).default([]),
    alternatives: z.array(z.string().trim().min(1, 'Preencha a alternativa').max(1000)).min(2).max(5),
    alternativeImages: z.array(questionImageUrl.nullable()).optional(),
    correctIndex: z.number().int().min(0),
    explanation: z.string().trim().max(4000).nullable().optional(),
    difficulty: z.enum(['easy', 'medium', 'hard'], { errorMap: () => ({ message: 'Informe a dificuldade' }) }),
    shared: z.boolean().default(false),
  })
  .refine((data) => data.correctIndex < data.alternatives.length, {
    message: 'Marque a alternativa correta',
    path: ['correctIndex'],
  })

export const shareQuestionSchema = z.object({ shared: z.boolean() })

export const listQuestionsQuerySchema = z.object({
  scope: z.enum(['all', 'mine', 'shared']).default('all'),
  subjectId: z.string().uuid().optional(),
  topicId: z.string().uuid().optional(),
  authorId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'unset']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type CreateTopicInput = z.infer<typeof createTopicSchema>
export type SaveQuestionInput = z.infer<typeof saveQuestionSchema>
export type ListQuestionsQuery = z.infer<typeof listQuestionsQuerySchema>
