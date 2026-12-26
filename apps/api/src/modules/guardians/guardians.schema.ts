import { z } from 'zod'

export const createGuardianAccountBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório'),
  email: z.string().trim().email('Email inválido'),
  phone: z.string().trim().min(8, 'Telefone inválido'),
  password: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
  studentIds: z.array(z.string().uuid()).min(1, 'Vincule ao menos um estudante'),
})

export const updateGuardianAccountBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório').optional(),
  email: z.string().trim().email('Email inválido').optional(),
  phone: z.string().trim().min(8, 'Telefone inválido').optional(),
  studentIds: z.array(z.string().uuid()).min(1, 'Vincule ao menos um estudante').optional(),
}).refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo para atualizar')

export const changeGuardianPasswordBodySchema = z.object({
  password: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
})

export type CreateGuardianAccountBody = z.infer<typeof createGuardianAccountBodySchema>
export type UpdateGuardianAccountBody = z.infer<typeof updateGuardianAccountBodySchema>
