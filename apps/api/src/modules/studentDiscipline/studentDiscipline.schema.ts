import { z } from 'zod'

const studentIdSchema = z.string().uuid('Aluno inválido')

const baseEntrySchema = z.object({
  title: z.string().trim().min(1, 'Informe um título').max(160),
  description: z.string().trim().min(1, 'Informe a descrição').max(4000),
  issuedAt: z.coerce.date().optional(),
})

export const studentDisciplineParamsSchema = z.object({ studentId: studentIdSchema })
export const searchDisciplineStudentsQuerySchema = z.object({ search: z.string().trim().min(1).max(100) })
export const createWarningSchema = baseEntrySchema.extend({
  severity: z.enum(['leve', 'suspensao', 'expulsao']),
})
export const createOccurrenceSchema = baseEntrySchema

export type CreateWarningInput = z.infer<typeof createWarningSchema>
export type CreateOccurrenceInput = z.infer<typeof createOccurrenceSchema>
