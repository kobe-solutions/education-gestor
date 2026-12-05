import { z } from 'zod'

export const CONTRACT_TYPES = ['clt', 'temporario', 'horista', 'efetivo'] as const
export const WORK_SHIFTS = ['matutino', 'vespertino', 'noturno', 'integral'] as const
export const AVAILABLE_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
export const EMPLOYMENT_STATUSES = ['ativo', 'inativo', 'licenca'] as const
export const SEX_OPTIONS = ['M', 'F', 'outro'] as const

export const userRoleSchema = z.enum(['gestor', 'professor'])

const optionalString = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().optional()
)

const optionalDate = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().date().optional()
)

export const createTeacherBodySchema = z.object({
  // Obrigatórios
  name: z.string().trim().min(2, 'Nome obrigatório'),
  email: z.string().trim().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  // Identificação pessoal
  cpf: optionalString,
  rg: optionalString,
  birthDate: optionalDate,
  sex: z.enum(SEX_OPTIONS).optional(),
  nationality: optionalString,
  maritalStatus: optionalString,
  // Contato
  phone: optionalString,
  // Endereço
  addressCep: z.string().optional(),
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressComplement: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
  // Dados profissionais
  position: z.string().optional(),
  contractType: z.enum(CONTRACT_TYPES).optional(),
  workload: z.string().optional(),
  workShift: z.enum(WORK_SHIFTS).optional(),
  availableDays: z.array(z.enum(AVAILABLE_DAYS)).optional(),
  availableShifts: z.array(z.enum(WORK_SHIFTS)).optional(),
  // Formação acadêmica
  educationLevel: z.string().optional(),
  degree: z.string().optional(),
  institution: z.string().optional(),
  professionalRegistry: z.string().optional(),
  // Dados financeiros
  bank: z.string().optional(),
  agency: z.string().optional(),
  accountNumber: z.string().optional(),
  accountType: z.string().optional(),
  pixKey: z.string().optional(),
})

export const updateTeacherBodySchema = createTeacherBodySchema
  .omit({ password: true })
  .partial()
  .extend({
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  })

export const loginTeacherBodySchema = z.object({
  schoolId: z.string().uuid(),
  email: z.string().email(),
  password: z.string().min(8),
})

export const changePasswordBodySchema = z.object({
  password: z.string().min(8),
})

export type CreateTeacherBody = z.infer<typeof createTeacherBodySchema>
export type UpdateTeacherBody = z.infer<typeof updateTeacherBodySchema>
export type LoginTeacherBody = z.infer<typeof loginTeacherBodySchema>
