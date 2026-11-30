import { z } from 'zod'

const timeRegex = /^\d{2}:\d{2}$/

export const createClassPeriodBodySchema = z.object({
  name: z.string().min(1),
  startTime: z.string().regex(timeRegex, 'Formato HH:MM'),
  endTime: z.string().regex(timeRegex, 'Formato HH:MM'),
  order: z.number().int().min(1),
}).refine((data) => data.endTime > data.startTime, {
  message: 'O horário de término deve ser posterior ao horário de início.',
  path: ['endTime'],
})

export const createClassPeriodsBatchBodySchema = z.object({
  periods: z.array(createClassPeriodBodySchema).min(1).max(30),
})

export const updateClassPeriodBodySchema = z.object({
  name: z.string().min(1).optional(),
  startTime: z.string().regex(timeRegex, 'Formato HH:MM').optional(),
  endTime: z.string().regex(timeRegex, 'Formato HH:MM').optional(),
  order: z.number().int().min(1).optional(),
})

export type CreateClassPeriodBody = z.infer<typeof createClassPeriodBodySchema>
export type CreateClassPeriodsBatchBody = z.infer<typeof createClassPeriodsBatchBodySchema>
export type UpdateClassPeriodBody = z.infer<typeof updateClassPeriodBodySchema>
