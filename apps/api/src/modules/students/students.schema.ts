import { z } from 'zod'

export const ENROLLMENT_STATUSES = ['active', 'inactive', 'transferred', 'cancelled'] as const
export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const
export const SEX_OPTIONS = ['M', 'F', 'outro'] as const
export const DOCUMENT_TYPES = ['historico', 'boletim', 'identidade', 'outros'] as const

const optionalString = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().optional()
)

const optionalEmail = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().email('Email inválido').optional()
)

const optionalDate = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().date().optional()
)

export const createStudentBodySchema = z.object({
  name: z.string().min(2),
  email: optionalEmail,
  cpf: optionalString,
  rg: optionalString,
  birthDate: optionalDate,
  sex: z.enum(SEX_OPTIONS).optional(),
  bloodType: z.enum(BLOOD_TYPES).optional(),
  naturalidade: optionalString,
  phone: optionalString,
  motherName: optionalString,
  fatherName: optionalString,
  motherPhone: optionalString,
  addressCep: optionalString,
  addressStreet: optionalString,
  addressNumber: optionalString,
  addressComplement: optionalString,
  addressNeighborhood: optionalString,
  addressCity: optionalString,
  addressState: optionalString,
  comorbidities: optionalString,
  observations: optionalString,
  enrollmentDate: optionalDate,
  internalCode: optionalString,
})

export const updateStudentBodySchema = createStudentBodySchema.partial().extend({
  enrollmentStatus: z.enum(ENROLLMENT_STATUSES).optional(),
})

export const upsertMedicalBodySchema = z.object({
  allergies: z.string().optional(),
  medications: z.string().optional(),
  foodRestrictions: z.string().optional(),
  diseases: z.string().optional(),
  medicalContact: z.string().optional(),
  additionalNotes: z.string().optional(),
})

export const createGuardianBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório'),
  email: optionalEmail,
  phone: optionalString,
  cpf: optionalString,
  profession: optionalString,
  relationship: z.string().trim().min(2, 'Parentesco obrigatório'),
  isResponsible: z.boolean().default(false),
  isAuthorizedPickup: z.boolean().default(false),
})

export const updateGuardianBodySchema = createGuardianBodySchema.partial()

export type CreateStudentBody = z.infer<typeof createStudentBodySchema>
export type UpdateStudentBody = z.infer<typeof updateStudentBodySchema>
export type UpsertMedicalBody = z.infer<typeof upsertMedicalBodySchema>
export type CreateGuardianBody = z.infer<typeof createGuardianBodySchema>
